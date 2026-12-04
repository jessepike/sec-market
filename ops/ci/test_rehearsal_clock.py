import os
import subprocess
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
CLOCK = REPO / "web/scripts/pipeline/rehearsal-clock.mjs"
GATE = (REPO / "web/scripts/pipeline/gate.py").read_text()


def node(code, at=None):
    env = dict(os.environ)
    env.pop("SMP_REHEARSAL_NOW", None)
    if at:
        env["SMP_REHEARSAL_NOW"] = at
    return subprocess.run(["node", "--import=" + str(CLOCK), "-e", code], env=env,
                          capture_output=True, text=True, check=True).stdout.strip()


class RehearsalClockTests(unittest.TestCase):
    def test_rehearsal_reads_the_clock_as_of_the_replayed_collection(self):
        # Dec 4 2026: with the real clock, certify:sec stamped "now" beside a day-old
        # collection and the certified tier refused it in every rehearsal.
        out = node("console.log(new Date().toISOString(), new Date(Date.now()).toISOString(), typeof Date())", "2026-12-03T06:17:19Z")
        first, second, kind = out.split()
        self.assertTrue(first.startswith("2026-12-03T06:17:1"))
        self.assertTrue(second.startswith("2026-12-03T06:17:1"))
        self.assertEqual(kind, "string")

    def test_explicit_dates_and_subclasses_are_unchanged(self):
        out = node("class X extends Date {}; console.log(new Date(0).toISOString(), Date.parse('2020-01-01'), new X(0).toISOString(), new Date() instanceof Date)", "2026-12-03T06:17:19Z")
        self.assertEqual(out, "1970-01-01T00:00:00.000Z 1577836800000 1970-01-01T00:00:00.000Z true")

    def test_without_the_variable_the_clock_is_real(self):
        year = int(node("console.log(new Date().getUTCFullYear())"))
        self.assertGreaterEqual(year, 2026)
        self.assertNotIn("2026-12-03T06:17", node("console.log(new Date().toISOString())"))

    def test_only_a_rehearsal_sets_the_replay_clock(self):
        self.assertIn('if rehearsal and replay_at:\n            # Read the clock', GATE)
        self.assertEqual(GATE.count('SMP_REHEARSAL_NOW'), 1)


if __name__ == "__main__":
    unittest.main()
