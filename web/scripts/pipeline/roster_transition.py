"""Roster transition (D-138, SEC-083) and RSS publication-date activation (D-158).

The authority chain (H to J, see q4_qualification_origin) pins exact contract
bytes. A roster change adds suppliers and sources without touching anything J
already contains, so this module proves the current contract is exactly J plus
the reviewed additions in contracts/roster-transition.json, and hands the
qualification and seeding authorities J itself. Every addition is reversible by
inversion: removing the listed rows must give back J byte for byte. D-158\nadditionally removes only the explicitly enumerated publication-date mode\nbefore applying the existing inverse.
"""
import copy
import json
from pathlib import Path

from contracts import RSS_DATE_MODE, digest, require

BASE_SHA256 = '47b9f22636f0e6ea79cf830ae90aab844d8f554d44110a5bb08f29f00266593a'
KIND = 'additive_roster_transition'
RSS_KIND = 'roster_and_rss_date_transition'
# D-148: the daily AI budget may change with the roster, as a declared base-to-activated pair
# that inversion restores. Nothing else in J's model block may change.
MODEL_BUDGET_KEYS = frozenset({'maxCallsPerRun', 'maxDocumentsPerRun'})
TRANSITION = Path(__file__).resolve().parents[3] / 'contracts/roster-transition.json'


def load_transition(path=TRANSITION):
    path = Path(path)
    if not path.exists():
        return None
    value = json.loads(path.read_bytes())
    require(type(value) is dict and set(value) - {'modelChanges', 'rssDateModeSourceIds'} == {'schemaVersion', 'kind', 'baseContractSha256',
                                                  'activatedContractSha256', 'addedSuppliers', 'addedSources',
                                                  'appendedSourceIds'} and
            value['schemaVersion'] == 1 and value['kind'] in (KIND, RSS_KIND) and value['baseContractSha256'] == BASE_SHA256,
            'ROSTER_TRANSITION_SHAPE_DIFFERS')
    require(all(type(value[k]) is list and all(type(x) is str for x in value[k]) and len(set(value[k])) == len(value[k])
                for k in ('addedSuppliers', 'addedSources')), 'ROSTER_TRANSITION_LISTS_INVALID')
    require(type(value['appendedSourceIds']) is dict and all(
        type(ids) is list and ids and all(type(i) is str for i in ids) for ids in value['appendedSourceIds'].values()),
        'ROSTER_TRANSITION_APPENDS_INVALID')
    require((value['kind'] == RSS_KIND) == ('rssDateModeSourceIds' in value),
            'RSS_DATE_TRANSITION_KIND_DIFFERS')
    if value['kind'] == RSS_KIND:
        ids = value['rssDateModeSourceIds']
        require(type(ids) is list and ids and all(type(x) is str for x in ids) and
                len(ids) == len(set(ids)), 'RSS_DATE_TRANSITION_LIST_INVALID')
    changes = value.get('modelChanges', {})
    require(type(changes) is dict and set(changes) <= MODEL_BUDGET_KEYS and all(
        type(change) is dict and set(change) == {'base', 'activated'} and
        all(type(change[k]) is int and change[k] > 0 for k in ('base', 'activated'))
        for change in changes.values()), 'ROSTER_TRANSITION_MODEL_CHANGES_INVALID')
    return value


def invert(contract, transition):
    """Undo exactly the declared date-mode change and roster additions."""
    added_suppliers, added_sources = set(transition['addedSuppliers']), set(transition['addedSources'])
    appended = transition['appendedSourceIds']
    base = copy.deepcopy(contract)
    if transition['kind'] == RSS_KIND:
        ids = transition['rssDateModeSourceIds']
        require(len(ids) == len(set(ids)) and set(ids) ==
                {s['id'] for s in base['sources'] if s['kind'] == 'rss'},
                'RSS_DATE_TRANSITION_INVENTORY_DIFFERS')
        require(all(('rssDateMode' not in s) if s['id'] not in ids else
                    s.get('rssDateMode') == RSS_DATE_MODE for s in base['sources']),
                'RSS_DATE_TRANSITION_MODE_DIFFERS')
        for source in base['sources']:
            if source['id'] in ids:
                del source['rssDateMode']
    else:
        require(transition['kind'] == KIND and 'rssDateModeSourceIds' not in transition,
                'RSS_DATE_TRANSITION_KIND_DIFFERS')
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


def is_roster_successor(contract, transition=None):
    transition = transition if transition is not None else load_transition()
    return bool(transition) and digest(contract) == transition['activatedContractSha256']


def base_contract(contract, transition=None):
    """J for J or its explicitly declared successor; anything else is refused."""
    if digest(contract) == BASE_SHA256:
        return contract
    transition = transition if transition is not None else load_transition()
    require(transition is not None and digest(contract) == transition['activatedContractSha256'],
            'ROSTER_TRANSITION_NOT_AUTHORIZED')
    base = invert(contract, transition)
    require(digest(base) == BASE_SHA256, 'ROSTER_TRANSITION_INVERSE_DIFFERS')
    return base


def authority_contract(contract):
    """The contract qualification authorities judge: J when this is J's roster successor, else unchanged."""
    transition = load_transition()
    if transition and digest(contract) == transition['activatedContractSha256']:
        return base_contract(contract, transition)
    return contract
