"""Additive roster transition (D-138, SEC-083).

The authority chain (H to J, see q4_qualification_origin) pins exact contract
bytes. A roster change adds suppliers and sources without touching anything J
already contains, so this module proves the current contract is exactly J plus
the reviewed additions in contracts/roster-transition.json, and hands the
qualification and seeding authorities J itself. Every addition is reversible by
inversion: removing the listed rows must give back J byte for byte.
"""
import copy
import json
from pathlib import Path

from contracts import ContractError, digest, require

BASE_SHA256 = '47b9f22636f0e6ea79cf830ae90aab844d8f554d44110a5bb08f29f00266593a'
KIND = 'additive_roster_transition'
# D-148: the daily AI budget may change with the roster, as a declared base-to-activated pair
# that inversion restores. Nothing else in J's model block may change.
MODEL_BUDGET_KEYS = frozenset({'maxCallsPerRun', 'maxDocumentsPerRun'})
TRANSITION = Path(__file__).resolve().parents[3] / 'contracts/roster-transition.json'
# Only this reviewed SEC comparison change is reversible. Supplier and source
# registrations, claim groups and the requirement to prove every claim remain.
DELISTING = {'supplierId': 'varonis', 'form': '25-NSE', 'filed': '2026-12-28', 'accession': '0001354457-26-001222'}
OLD_COHORT = '623b86f973e29a8a8273a6d633704019a3bb82e368e2cbd574a2e4138ff3a4dc'
NEW_COHORT = '3694af2eeb6e6396dc044a530b1acdd140c3582ec15dc8d48396fcac6c984ce9'


def load_transition(path=TRANSITION):
    path = Path(path)
    if not path.exists():
        return None
    value = json.loads(path.read_bytes())
    require(type(value) is dict and set(value) - {'modelChanges', 'secDelisting'} == {'schemaVersion', 'kind', 'baseContractSha256',
                                                  'activatedContractSha256', 'addedSuppliers', 'addedSources',
                                                  'appendedSourceIds'} and
            value['schemaVersion'] == 1 and value['kind'] == KIND and value['baseContractSha256'] == BASE_SHA256,
            'ROSTER_TRANSITION_SHAPE_DIFFERS')
    require('secDelisting' not in value or value['secDelisting'] == DELISTING, 'ROSTER_DELISTING_DIFFERS')
    require(all(type(value[k]) is list and all(type(x) is str for x in value[k]) and len(set(value[k])) == len(value[k])
                for k in ('addedSuppliers', 'addedSources')), 'ROSTER_TRANSITION_LISTS_INVALID')
    require(type(value['appendedSourceIds']) is dict and all(
        type(ids) is list and ids and all(type(i) is str for i in ids) for ids in value['appendedSourceIds'].values()),
        'ROSTER_TRANSITION_APPENDS_INVALID')
    changes = value.get('modelChanges', {})
    require(type(changes) is dict and set(changes) <= MODEL_BUDGET_KEYS and all(
        type(change) is dict and set(change) == {'base', 'activated'} and
        all(type(change[k]) is int and change[k] > 0 for k in ('base', 'activated'))
        for change in changes.values()), 'ROSTER_TRANSITION_MODEL_CHANGES_INVALID')
    return value


def invert(contract, transition):
    """Remove exactly the declared additions and return the base contract."""
    added_suppliers, added_sources = set(transition['addedSuppliers']), set(transition['addedSources'])
    appended = transition['appendedSourceIds']
    base = copy.deepcopy(contract)
    if 'secDelisting' in transition:
        require(transition['secDelisting'] == DELISTING and digest(base.get('certifiedCohorts')) == NEW_COHORT,
                'ROSTER_DELISTING_DIFFERS')
        base['certifiedCohorts'][0]['supplierIds'].insert(14, 'varonis')
        require(digest(base['certifiedCohorts']) == OLD_COHORT, 'ROSTER_DELISTING_INVERSE_DIFFERS')
    present_suppliers = {s['id'] for s in contract['suppliers']}
    present_sources = {s['id'] for s in contract['sources']}
    require(added_suppliers <= present_suppliers and added_sources <= present_sources,
            'ROSTER_TRANSITION_ADDITION_MISSING')
    require(not set(appended) & added_suppliers and set(appended) <= present_suppliers,
            'ROSTER_TRANSITION_APPEND_TARGET_INVALID')
    for supplier_id, ids in appended.items():
        require(set(ids) <= added_sources, 'ROSTER_TRANSITION_APPEND_NOT_ADDED')
    base['suppliers'] = [s for s in base['suppliers'] if s['id'] not in added_suppliers]
    base['sources'] = [s for s in base['sources'] if s['id'] not in added_sources]
    for supplier in base['suppliers']:
        ids = appended.get(supplier['id'])
        if ids:
            require(supplier['sourceIds'][-len(ids):] == ids, 'ROSTER_TRANSITION_APPEND_ORDER_DIFFERS')
            supplier['sourceIds'] = supplier['sourceIds'][:-len(ids)]
    for source in contract['sources']:
        if source['id'] in added_sources:
            owner = source['supplierId']
            require(owner in added_suppliers or source['id'] in appended.get(owner, []),
                    'ROSTER_TRANSITION_SOURCE_OWNER_UNDECLARED')
    for key, change in transition.get('modelChanges', {}).items():
        require(contract['model'].get(key) == change['activated'], 'ROSTER_TRANSITION_MODEL_CHANGE_DIFFERS')
        base['model'][key] = change['base']
    return base


def earlier_successor(contract, transition):
    """The declared transition narrowed to what an earlier successor of J contains.

    A roster change only adds: each later transition keeps every earlier addition and
    adds more. Old receipts are re-verified under the contract they ran with, so the
    contract one roster change back (for example D-157, before D-160 added two sources)
    must still resolve to J. It does only through additions listed in today's reviewed
    transition, in the same order, and only when removing them gives J byte for byte;
    anything else is refused. Dec 5 2026: without this, the first collection after D-160
    failed with QUALIFICATION_ACTIVATION_NOT_EXTERNALLY_AUTHENTICATED.
    """
    suppliers = {s['id'] for s in contract['suppliers']}
    sources = {s['id'] for s in contract['sources']}
    narrowed = copy.deepcopy(transition)
    if digest(contract.get('certifiedCohorts')) == OLD_COHORT:
        narrowed.pop('secDelisting', None)
    narrowed['addedSuppliers'] = [s for s in transition['addedSuppliers'] if s in suppliers]
    narrowed['addedSources'] = [s for s in transition['addedSources'] if s in sources]
    appended = {}
    for owner, ids in transition['appendedSourceIds'].items():
        present = [i for i in ids if i in sources]
        require(present == ids[:len(present)], 'ROSTER_TRANSITION_EARLIER_APPEND_ORDER_DIFFERS')
        if present:
            appended[owner] = present
    narrowed['appendedSourceIds'] = appended
    changes = {}
    for key, change in transition.get('modelChanges', {}).items():
        value = contract['model'].get(key)
        require(value in (change['base'], change['activated']), 'ROSTER_TRANSITION_MODEL_CHANGE_DIFFERS')
        if value == change['activated']:
            changes[key] = change
    narrowed['modelChanges'] = changes
    narrowed['activatedContractSha256'] = digest(contract)
    return narrowed


def is_roster_successor(contract, transition=None):
    transition = transition if transition is not None else load_transition()
    return bool(transition) and digest(contract) == transition['activatedContractSha256']


def base_contract(contract, transition=None):
    """J for J or for its declared additive successor; anything else is refused."""
    if digest(contract) == BASE_SHA256:
        return contract
    transition = transition if transition is not None else load_transition()
    require(transition is not None, 'ROSTER_TRANSITION_NOT_AUTHORIZED')
    if digest(contract) != transition['activatedContractSha256']:
        transition = earlier_successor(contract, transition)
    base = invert(contract, transition)
    require(digest(base) == BASE_SHA256, 'ROSTER_TRANSITION_INVERSE_DIFFERS')
    return base


def authority_contract(contract):
    """The contract qualification authorities judge: J when this is J's roster successor, else unchanged."""
    transition = load_transition()
    if transition and digest(contract) == transition['activatedContractSha256']:
        return base_contract(contract, transition)
    if (transition and type(contract) is dict and {'suppliers', 'sources', 'model'} <= set(contract)
            and digest(contract) != BASE_SHA256):
        # An earlier roster successor (an old receipt's own contract) also judges as J.
        try:
            return base_contract(contract, transition)
        except ContractError:
            pass
    return contract
