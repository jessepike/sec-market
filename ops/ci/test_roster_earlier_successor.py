import copy
import json
import subprocess
import sys
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / "web/scripts/pipeline"))
import roster_transition as rt  # noqa: E402
from contracts import ContractError, digest  # noqa: E402


def at(commit, path="contracts/market.json"):
    return json.loads(subprocess.run(["git", "-C", str(REPO), "show", f"{commit}:{path}"],
                                     capture_output=True, check=True).stdout)


class EarlierSuccessorTests(unittest.TestCase):
    """Dec 5 2026: the first collection after D-160 re-verified receipts made under the
    D-157 contract and failed with QUALIFICATION_ACTIVATION_NOT_EXTERNALLY_AUTHENTICATED."""

    def setUp(self):
        self.transition = rt.load_transition()

    def test_current_contract_still_resolves(self):
        current = json.loads((REPO / "contracts/market.json").read_bytes())
        self.assertEqual(digest(rt.base_contract(current, self.transition)), rt.BASE_SHA256)

    def test_earlier_roster_contracts_resolve_to_J(self):
        for commit in ("79af51f", "8e249204", "71a029fc"):  # D-160, D-157, D-156
            try:
                old = at(commit)
            except subprocess.CalledProcessError:
                self.skipTest("history not available")
            self.assertNotEqual(digest(old), self.transition["activatedContractSha256"])
            self.assertEqual(digest(rt.base_contract(old, self.transition)), rt.BASE_SHA256, commit)
            self.assertEqual(digest(rt.authority_contract(old)), rt.BASE_SHA256, commit)

    def test_an_undeclared_change_is_still_refused(self):
        current = json.loads((REPO / "contracts/market.json").read_bytes())
        bad = copy.deepcopy(current)
        bad["sources"] = [s for s in bad["sources"] if s["id"] != "github-advanced-security:citation:TR-ghas-1-alt"]
        bad["sources"][0]["url"] += "x"
        with self.assertRaises(ContractError):
            rt.base_contract(bad, self.transition)
        self.assertEqual(digest(rt.authority_contract(bad)), digest(bad))

    def test_out_of_order_append_is_refused(self):
        current = json.loads((REPO / "contracts/market.json").read_bytes())
        bad = copy.deepcopy(current)
        drop = "github-advanced-security:official:3"
        bad["sources"] = [s for s in bad["sources"] if s["id"] != drop]
        for s in bad["suppliers"]:
            s["sourceIds"] = [i for i in s["sourceIds"] if i != drop]
        with self.assertRaises(ContractError):
            rt.base_contract(bad, self.transition)


if __name__ == "__main__":
    unittest.main()
