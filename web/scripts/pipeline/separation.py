"""Versioned intake/reporting semantics and exact subject-policy migration."""
import copy
import json

from contracts import digest, instant, require
from selection import collection_policy

MODE = 'daily_intake_with_separate_history'
MEASURE = 'daily_source_intake_v2'


def enabled(contract):
    return contract.get('collection', {}).get('mode') == MODE


def audit_version(contract):
    return 2 if enabled(contract) else 1


def original_contract(store, origin):
    plan = store.read('runs/' + origin['runId'] + '/plan.json')
    require(plan is not None, 'Original policy plan missing')
    # Contracts are content-addressed and write-once: read, parse and hash each one
    # once per process. The release gate asked for them about 70,000 times on Nov 17
    # (rehearsal 44128681404), re-parsing a 350 KB file each time. Callers treat the
    # result as read-only (semantic_context and onboarding deep-copy before editing).
    verified = (str(store.root), plan['contractSha256'])
    contract = _VERIFIED_CONTRACTS.get(verified)
    if contract is None:
        contract = store.read('contracts/' + plan['contractSha256'] + '.json')
        require(contract is not None and digest(contract) == plan['contractSha256'], 'Original contract integrity differs')
        _VERIFIED_CONTRACTS[verified] = contract
    return contract


_VERIFIED_CONTRACTS = {}


def semantic_context(contract, source_id):
    source = next((s for s in contract['sources'] if s['id'] == source_id), None)
    require(source is not None, 'Semantic source binding missing')
    supplier = next(s for s in contract['suppliers'] if s['id'] == source['supplierId'])
    policy = copy.deepcopy({k: v for k, v in contract.items() if k not in ('version', 'sources', 'suppliers')})
    policy.get('collection', {}).pop('mode', None)
    # Archive/fetch-check settings decide what is looked at, not how a document is
    # judged, so they cannot invalidate earlier reviews. Absent in older policies.
    for key in ('historyWindowDays', 'maxFetchAuditDocumentsPerSource'):
        policy.get('collection', {}).pop(key, None)
    return {'policy': policy, 'supplier': supplier, 'source': source,
            'semanticReviewRules': 'source-statement-and-review-checks-v1'}


def bridge(original, current, source_id):
    # The same (original, current, source) bridge was rebuilt about 55,000 times per
    # gate run, each time deep-copying and hashing two 350 KB contracts. Reuse it
    # while both arguments are the very same objects. A changed or rebuilt contract
    # is a different object and is bridged afresh.
    key = (id(original), id(current), source_id)
    cached = _BRIDGES.get(key)
    if cached is not None and cached[0] is original and cached[1] is current:
        return dict(cached[2])
    old_context, context = semantic_context(original, source_id), semantic_context(current, source_id)
    if digest(current) in STRICT_BRIDGE_CONTRACTS:
        require(old_context == context, 'Retained semantic policy/source/supplier context differs')
    else:
        require(_judged(old_context, context) == _judged(context, context), 'Retained semantic policy/source/supplier context differs')
    result = {'schemaVersion': 1, 'originalContractSha256': digest(original),
              'currentContractSha256': digest(current), 'semanticContextSha256': digest(context)}
    _BRIDGES[key] = (original, current, result)
    return dict(result)


_BRIDGES = {}

# Two contract changes leave how a retained document is judged untouched, so a
# retained review still carries across them (2026-12-01, both of that day's
# collections stopped on this check):
# - the daily AI budget decides how many documents are read (D-156 doubled it);
# - sources appended to a supplier's inventory (D-157 added newsroom sources to
#   12 suppliers). Only an append is accepted; a removed or reordered id is not.
# The recorded digest stays the full current context, so bridges between
# contracts that differ in neither keep their earlier digests.
MODEL_BUDGET_KEYS = ('maxCallsPerRun', 'maxDocumentsPerRun')
RSS_DATE_KEY = 'rssDates'
# Receipts already archived were judged with the exact comparison. Replaying them
# with the looser one changed which retained reviews count, and the rehearsal
# stopped on "Separated processing partition proof differs" (Dec 1, run
# 46761500328). Every contract collected before this change keeps the exact
# comparison; later contracts use the looser one.
STRICT_BRIDGE_CONTRACTS = frozenset((
    '1d04b857a02ce8635b1507736e4850263ab8c3a2a4852942e67ae81e5a4c84c1',
    '244f6742a2144c750de8a78757b0521c311bb6ae5a2f0782cfa7d28d60479448',
    '29fd9835a46898610b58855f21c0b567afb7c2b0dc08fcdd3277115ef112b04f',
    '47b9f22636f0e6ea79cf830ae90aab844d8f554d44110a5bb08f29f00266593a',
    '79cdd19b962ee3adbb5d9e1a43cbc389b3c9196a6c0a2105ea455c8bd70f9f60',
    '8b44bcbec679c178836408c4d98c7230a85572784b0257ef21d21d3b03b445db',
    '8f6ae74a16b3c06d7bff545df59b47f267b53616ac215d575b19bfc5d7152e6f',
    '9320f2628a6667f853b312ecd912922808919d70ecf274b9895a89ee92eb3504',
    '96d48c637822af9f500c08e152d3b95a4930bc764cc71dcf2e21e56444406655',
    'b74dbdde17bd5684228a94606d9cf28e2610caa6880786df06e7aee7af3175ab',
    'de1932f7698d6b5ec86c23da52e77b1440c34d368e101c2aaabcbae6b39abfbe',
    'ea9fa9b42a96f6715839de0d51cb58f9238f13618e5aecad2f5575524c1679b1',
))


def _judged(context, current):
    """The context without the budget, and with an appended inventory matched to current."""
    judged = dict(context)
    # This one change in which companies receive SEC certification does not
    # change source-statement review. Preserve the actual policy hashes on
    # receipts, including old receipts replayed against their original policy.
    from roster_transition import OLD_COHORT, NEW_COHORT
    before = context['policy'].get('certifiedCohorts')
    after = current['policy'].get('certifiedCohorts')
    if before != after and digest(before) == OLD_COHORT and digest(after) == NEW_COHORT:
        judged['policy'] = dict(context['policy'], certifiedCohorts=after)
    model = context['policy'].get('model')
    if isinstance(model, dict) and any(key in model for key in MODEL_BUDGET_KEYS):
        judged['policy'] = dict(judged['policy'], model={
            key: value for key, value in model.items() if key not in MODEL_BUDGET_KEYS})
    ids, now = context['supplier'].get('sourceIds'), current['supplier'].get('sourceIds')
    if isinstance(ids, list) and isinstance(now, list) and len(ids) < len(now) and now[:len(ids)] == ids:
        judged['supplier'] = dict(context['supplier'], sourceIds=now)
    # D-158: an RSS source's date mode decides which feed items count as current, not how a
    # document is judged, so adding it to a source keeps that source's retained reviews.
    if RSS_DATE_KEY in context['source']:
        judged['source'] = {k: v for k, v in context['source'].items() if k != RSS_DATE_KEY}
    return judged


def compatible(original, current, source_id):
    try:
        bridge(original, current, source_id)
        return True
    except (ValueError, KeyError, StopIteration):
        return False


def document_context(source, observed, view):
    return {'sourceId': source['id'], 'requestedUrl': observed['requestedUrl'],
            'finalUrl': observed.get('finalUrl', observed['requestedUrl']), 'contentType': observed.get('contentType'),
            'extractor': view['extractor'], 'modelTextSha256': digest(view['modelText'].encode()),
            'compressedInput': view['compressedInput']}


def document_cache_key(contract, source, observed, view):
    value = {'supplier': source['supplierId'], 'body': observed['body']['sha256'],
             'contract': digest(contract), 'extractor': view['extractor']}
    if enabled(contract):
        value['inputContext'] = document_context(source, observed, view)
    return digest(value)


def summary(inventory, reviewed, held, pending, **extra):
    require(reviewed | pending == inventory and not reviewed & pending and held.issubset(reviewed),
            'Review inventory partition differs')
    return {'complete': not pending, 'inventoryDocuments': len(inventory), 'reviewedDocuments': len(reviewed),
            'pendingDocuments': len(pending), 'heldDocuments': len(held), **extra}


def totals(items, kind):
    fields = ('inventoryDocuments', 'reviewedDocuments', 'pendingDocuments', 'heldDocuments')
    if kind == 'processing':
        fields += ('changedDocuments', 'unknownDateDocuments')
        # Present only under policies with a history window.
        fields += tuple(f for f in ('archivedDocuments', 'notAboutSupplierDocuments')
                        if any(f in item[kind] for item in items))
    return {'complete': all(item[kind]['complete'] for item in items),
            **{field: sum(item[kind].get(field, 0) for item in items) for field in fields}}


def source_measure(receipt, source, contract, at, store, bounded_details=None, legacy_ok=False):
    """Derive separate measures; bounded_details comes only from independent replay."""
    empty = summary(set(), set(), set(), set())
    if bounded_details is not None:
        intake_ok = bounded_details['intakeComplete']
        details = bounded_details
    else:
        intake_ok = legacy_ok
        zero = {'archivedDocuments': 0, 'notAboutSupplierDocuments': 0} if 'historyWindowDays' in collection_policy(contract, receipt) else {}
        details = {'processing': {**empty, 'changedDocuments': 0, 'unknownDateDocuments': 0, **zero},
                   'historicalReview': empty}
    outcome = 'checked' if intake_ok else (receipt['outcome'] if receipt['outcome'] in ('blocked', 'failed') else 'not_checked')
    return {'taskId': receipt['taskId'], 'sourceId': receipt['sourceId'], 'supplierId': receipt['supplierId'],
            'outcome': outcome, 'intakeOutcome': outcome,
            'intakeErrorCode': None if intake_ok else (receipt.get('errorCode') or 'DAILY_INTAKE_INCOMPLETE'),
            'processingOutcome': receipt['outcome'], 'processingErrorCode': receipt.get('errorCode'),
            'processing': details['processing'], 'historicalReview': details['historicalReview']}
