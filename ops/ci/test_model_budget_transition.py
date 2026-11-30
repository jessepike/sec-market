"""D-148: the roster transition may declare daily AI budget changes, and nothing else in the model block."""
import copy
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'web/scripts/pipeline'))
from contracts import ContractError, digest
import roster_transition as roster

J = roster.BASE_SHA256


class ModelBudgetTransitionTests(unittest.TestCase):
    def setUp(self):
        self.market = json.loads((ROOT / 'contracts/market.json').read_bytes())
        self.transition = roster.load_transition()
        self.base_model = roster.base_contract(self.market)['model']

    def changed(self, **values):
        contract = copy.deepcopy(self.market)
        changes = dict(self.transition.get('modelChanges', {}))
        for key, value in values.items():
            changes[key] = {'base': self.base_model[key], 'activated': value}
            contract['model'][key] = value
        return contract, dict(self.transition, modelChanges=changes, activatedContractSha256=digest(contract))

    def test_declared_budget_change_inverts_to_j(self):
        contract, transition = self.changed(maxCallsPerRun=160, maxDocumentsPerRun=80)
        self.assertEqual(digest(roster.base_contract(contract, transition)), J)

    def test_undeclared_budget_change_is_refused(self):
        contract, transition = self.changed(maxCallsPerRun=160)
        contract['model']['maxDocumentsPerRun'] += 1
        transition['activatedContractSha256'] = digest(contract)
        with self.assertRaises(ContractError):
            roster.base_contract(contract, transition)

    def test_activated_value_must_match_the_contract(self):
        contract, transition = self.changed(maxCallsPerRun=160)
        transition['modelChanges']['maxCallsPerRun'] = {'base': self.base_model['maxCallsPerRun'], 'activated': 240}
        with self.assertRaises(ContractError):
            roster.base_contract(contract, transition)

    def test_other_model_keys_cannot_be_declared(self, tmp=None):
        import tempfile
        bad = dict(self.transition, modelChanges={'timeoutSeconds': {'base': 180, 'activated': 600}})
        with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False) as handle:
            json.dump(bad, handle)
        with self.assertRaises(ContractError):
            roster.load_transition(handle.name)
        Path(handle.name).unlink()


if __name__ == '__main__':
    unittest.main()
