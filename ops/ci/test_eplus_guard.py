import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import eplus_guard  # noqa: E402


def git(root, *args):
    return subprocess.run(["git", *args], cwd=root, check=True,
                          capture_output=True, text=True).stdout.strip()


class EplusGuardTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = self.tmp.name
        git(self.root, "init", "-q")
        git(self.root, "config", "user.email", "test@example.invalid")
        git(self.root, "config", "user.name", "t")
        Path(self.root, "README.md").write_text("base\n")
        git(self.root, "add", "-A")
        git(self.root, "commit", "-q", "-m", "base")
        self.base = git(self.root, "rev-parse", "HEAD")

    def tearDown(self):
        self.tmp.cleanup()

    def commit(self, path, text):
        p = Path(self.root, path)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text)
        git(self.root, "add", "-A")
        git(self.root, "commit", "-q", "-m", "change")
        return git(self.root, "rev-parse", "HEAD")

    def test_blocks_mention_in_docs(self):
        head = self.commit("docs/plan.md", "Share this with the ePlus team.\n")
        found = eplus_guard.violations(self.base, head, cwd=self.root)
        self.assertEqual([p for p, _ in found], ["docs/plan.md"])

    def test_allows_company_data(self):
        head = self.commit("web/src/data/tracker/x.ts", "name: 'ePlus inc.'\n")
        self.assertEqual(eplus_guard.violations(self.base, head, cwd=self.root), [])

    def test_ignores_removed_lines(self):
        self.commit("docs/old.md", "ePlus note\n")
        mid = git(self.root, "rev-parse", "HEAD")
        head = self.commit("docs/old.md", "neutral note\n")
        self.assertEqual(eplus_guard.violations(mid, head, cwd=self.root), [])

    def test_override(self):
        os.environ["ALLOW_EPLUS"] = "1"
        try:
            self.assertEqual(eplus_guard.main(["x", "a", "b"]), 0)
        finally:
            del os.environ["ALLOW_EPLUS"]


if __name__ == "__main__":
    unittest.main()
