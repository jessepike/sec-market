"""Git-backed evidence archive, using a dedicated private repository and no database.

Normal fast-forward pushes arbitrate concurrent writers. Every version has an
independently verifiable manifest; restoration needs no original worker disk.
"""
import json
import os
import re
import shutil
import subprocess
from pathlib import Path

from contracts import canonical, digest, require
from storage import LocalStore, ConflictError


# The evidence archive holds full copies of third-party pages, so it lives in a
# private repository of its own while the application repository is public.
# Runners reach it over SSH with a write deploy key scoped to that one repository.
EVIDENCE_REMOTE = "git@github.com:jessepike/sec-market-private.git"


# One run pushes the archive several times (bootstrap, seeding, collection,
# finish), and every push re-verified and re-read every archived file: about
# five full passes over a 2.6 GB archive that only grows (collection took 107
# of its 120 minutes on Dec 2, mostly restore and push). Evidence files are
# never written in place: the store writes a new file and renames or links it,
# Git checkout writes new files, and push() replaces a mirror file rather than
# writing into it. So a file whose inode, size and modification time are what they
# were when this process last hashed it still holds the same bytes. Each file
# is read and hashed once per process; later passes check only new files.
_SEEN = {}


def _stat_key(path):
    st = os.stat(path, follow_symlinks=False)
    # No change time: linking a file (restore, push) changes it, not the bytes.
    return (st.st_dev, st.st_ino, st.st_size, st.st_mtime_ns)


def _digest_file(path):
    """(sha256, bytes) of a file, hashing it only if it changed since last seen."""
    key = _stat_key(path)
    known = _SEEN.get(key)
    if known is not None:
        return known
    body = Path(path).read_bytes()
    result = (digest(body), len(body))
    # Keyed by identity, not name: a replaced file gets a new key.
    _SEEN[_stat_key(path)] = result
    return result


# GitHub refuses any file over 100 MiB. The file list passed that on Dec 20
# (104.3 MB with about 580,000 entries), and every archive push was declined.
# A large list is stored in parts; the logical manifest, and so every recorded
# manifestSha256, is the same as before. Small archives keep the single file.
MANIFEST_PART_BYTES = 40_000_000
MANIFEST_PARTS_DIR = "archive-manifest-parts"


def write_manifest(root, manifest, part_bytes=None):
    root = Path(root)
    part_bytes = part_bytes or MANIFEST_PART_BYTES
    parts_dir = root / MANIFEST_PARTS_DIR
    if parts_dir.exists():
        shutil.rmtree(parts_dir)
    raw = canonical(manifest)
    if len(raw) <= part_bytes:
        (root / "archive-manifest.json").write_bytes(raw)
        return
    parts, chunk, size = [], [], 2
    def flush():
        body = canonical(chunk)
        key = f"{MANIFEST_PARTS_DIR}/{len(parts):04d}.json"
        parts_dir.mkdir(parents=True, exist_ok=True)
        (root / key).write_bytes(body)
        parts.append({"key": key, "sha256": digest(body), "bytes": len(body)})
    for item in manifest["files"]:
        entry = len(canonical(item)) + 1
        if chunk and size + entry > part_bytes:
            flush()
            chunk, size = [], 2
        chunk.append(item)
        size += entry
    if chunk:
        flush()
    index = {"schemaVersion": 2, "logicalSchemaVersion": manifest["schemaVersion"], "parts": parts}
    (root / "archive-manifest.json").write_bytes(canonical(index))


def read_manifest(root):
    root = Path(root)
    manifest = json.loads((root / "archive-manifest.json").read_text())
    if manifest.get("schemaVersion") != 2:
        return manifest
    files = []
    for part in manifest["parts"]:
        key = part["key"]
        require(type(key) is str and re.fullmatch(MANIFEST_PARTS_DIR + r"/[0-9]{4}\.json", key), "Archive manifest part path invalid")
        path = root / key
        require(not path.is_symlink(), "Archive symlink prohibited")
        body = path.read_bytes()
        require(digest(body) == part["sha256"] and len(body) == part["bytes"], "Archive manifest part differs")
        files.extend(json.loads(body))
    return {"schemaVersion": manifest["logicalSchemaVersion"], "files": files}


class GitArchive:
    def __init__(self, mirror, remote, branch="data/archive"):
        require(branch == "data/archive", "Evidence must use the dedicated archive ref")
        require(remote == EVIDENCE_REMOTE or Path(remote).is_absolute(), "Unapproved archive remote")
        self.root = Path(mirror).resolve()
        self.remote, self.branch = remote, branch
        # Ordinary application fetches use refs/heads/* and do not download this
        # evidence history. Keep large source bodies out of routine app clones.
        self.remote_ref = "refs/archive/market-evidence"

    # Commands that move or write the whole archive (about 15 GB, 311k files on 2026-12-03) get
    # 20 minutes; a cold runner's full fetch crossed the old 3-minute limit in the Dec 3 publisher.
    _SLOW = {"fetch", "checkout", "add", "commit", "push"}

    def _git(self, *args, check=True):
        limit = 1200 if args and args[0] in self._SLOW else 180
        result = subprocess.run(["git", "-C", str(self.root), *args], capture_output=True, timeout=limit)
        if check:
            require(result.returncode == 0, "GIT_ARCHIVE_OPERATION_FAILED")
        return result

    # Dec 20: the 05:17 collection lost 74 minutes of work when one push failed
    # with no other writer on the archive. A transport failure is retried; a
    # real rejection (the remote moved) is not, since only a restore fixes it.
    PUSH_RETRY_WAITS = (20, 60)
    _REJECTED = re.compile(rb"non-fast-forward|fetch first|\[rejected\]|stale info")

    def _push_with_retry(self, sleep=None):
        import sys
        import time
        sleep = sleep or time.sleep
        for wait in self.PUSH_RETRY_WAITS + (None,):
            try:
                pushed = self._git("push", "origin", "HEAD:" + self.remote_ref, check=False)
            except subprocess.TimeoutExpired:
                pushed = subprocess.CompletedProcess([], 124, b"", b"push timed out")
            if not pushed.returncode:
                return pushed
            # Git's own message names the cause; it never holds archive content.
            reason = re.sub(rb"https?://\S+", b"<remote>", pushed.stderr or b"")[-300:].decode("utf-8", "replace")
            print(json.dumps({"archivePush": "failed", "returncode": pushed.returncode, "git": reason}), file=sys.stderr, flush=True)
            if wait is None or self._REJECTED.search(pushed.stderr or b""):
                return pushed
            sleep(wait)

    def _open(self):
        self.root.mkdir(parents=True, exist_ok=True)
        if not (self.root / ".git").exists():
            require(not any(self.root.iterdir()), "Dedicated archive mirror must start empty")
            self._git("init", "--initial-branch=" + self.branch)
            self._git("remote", "add", "origin", self.remote)
            self._git("config", "--local", "smp.evidenceArchive", "true")
        require(self._git("config", "--local", "--get", "smp.evidenceArchive").stdout.decode().strip() == "true", "Not a dedicated evidence mirror")
        require(self._git("config", "--get", "remote.origin.url").stdout.decode().strip() == self.remote, "Archive remote differs")
        self._git("config", "user.name", "Jesse Pike")
        self._git("config", "user.email", "jesse@keatingpike.com")
        refs = self._git("ls-remote", "origin", self.remote_ref).stdout.decode().split()
        if refs:
            expected = refs[0]
            require(re.fullmatch(r"[a-f0-9]{40}", expected), "Invalid remote archive ref")
            self._git("fetch", "--no-tags", "origin", self.remote_ref)
            require(self._git("rev-parse", "FETCH_HEAD").stdout.decode().strip() == expected, "Archive ref changed during fetch; retry")
            self._git("checkout", "-B", self.branch, "FETCH_HEAD")
            return expected
        return None

    def peek(self, key):
        """Read one archived file at the remote head without restoring the archive.

        A full restore downloads, checks out and hashes every archived file
        (over 15 minutes on 2026-11-29 and growing). Fetching only the head tree
        and the one blob takes seconds. Git object ids still bind the bytes to
        the commit. Returns (commit, bytes); bytes is None when the file is
        absent, and both are None when no archive exists.
        """
        require(key.startswith("state/") and ".." not in Path(key).parts, "Archive path escapes state")
        self.root.mkdir(parents=True, exist_ok=True)
        require(not any(self.root.iterdir()), "Archive peek needs an empty directory")
        self._git("init", "--initial-branch=" + self.branch)
        self._git("remote", "add", "origin", self.remote)
        refs = self._git("ls-remote", "origin", self.remote_ref).stdout.decode().split()
        if not refs:
            return None, None
        expected = refs[0]
        require(re.fullmatch(r"[a-f0-9]{40}", expected), "Invalid remote archive ref")
        self._git("fetch", "--no-tags", "--depth", "1", "--filter=blob:none", "origin", self.remote_ref)
        require(self._git("rev-parse", "FETCH_HEAD").stdout.decode().strip() == expected, "Archive ref changed during fetch; retry")
        if self._git("cat-file", "-e", "FETCH_HEAD:" + key, check=False).returncode != 0:
            return expected, None
        return expected, self._git("cat-file", "blob", "FETCH_HEAD:" + key).stdout

    def push(self, store, expected_commit=None):
        require(not self.root.is_relative_to(store.root), "Archive mirror must be outside source state")
        with LocalStore(self.root.parent / (self.root.name + "-lock")).lock("git-archive"):
            parent = self._open()
            if expected_commit is not None and parent != expected_commit:
                raise ConflictError("ARCHIVE_CHANGED_SINCE_RESTORE")
            previous = self.root / "archive-manifest.json"
            if previous.exists():
                self.verify(self.root)
            files = []
            for path in sorted(store.root.rglob("*")):
                key = path.relative_to(store.root).as_posix()
                if "locks" in path.relative_to(store.root).parts or path.name.startswith("."):
                    continue
                require(not path.is_symlink(), "Archive state contains symlink")
                if not path.is_file():
                    continue
                destination = self.root / "state" / key
                if destination.exists() and _stat_key(path)[:2] == _stat_key(destination)[:2]:
                    # The same file (restore hard-links state to the mirror, and a
                    # pushed file is linked back below): the mirror already holds
                    # these bytes, which verify() just checked against the manifest.
                    sha, size = _digest_file(path)
                    files.append({"key": "state/" + key, "sha256": sha, "bytes": size})
                    continue
                body = path.read_bytes()
                require(len(body) <= 50_000_000, "Archive file exceeds Git storage budget")
                if key.startswith("objects/"):
                    require(key == "objects/" + digest(body), "Corrupted source object")
                destination.parent.mkdir(parents=True, exist_ok=True)
                existing = destination.read_bytes() if destination.exists() else None
                if existing is not None and not key.startswith("heads/"):
                    require(existing == body, "Immutable remote evidence differs")
                if existing != body:
                    if existing is not None:
                        destination.unlink()  # never write through a link shared with restored state
                    try:
                        # Share the state file's inode so the next push skips it.
                        # Safe for the same reason restore links: neither tree
                        # is ever written in place.
                        os.link(path, destination)
                    except OSError:
                        destination.write_bytes(body)
                    _SEEN[_stat_key(destination)] = (digest(body), len(body))
                files.append({"key": "state/" + key, "sha256": digest(body), "bytes": len(body)})
            old_files = read_manifest(self.root)["files"] if previous.exists() else []
            # An incomplete local restore must never delete remote evidence.
            keys = {f["key"] for f in files}
            for item in old_files:
                if item["key"] not in keys:
                    require(not item["key"].startswith("state/heads/"), "Restore remote heads before writing archive")
                    files.append(item)
            files.sort(key=lambda f: f["key"])
            manifest = {"schemaVersion": 1, "files": files}
            write_manifest(self.root, manifest)
            # Archive commits contain no app and explicitly disable Git deployments.
            (self.root / "vercel.json").write_bytes(canonical({"git": {"deploymentEnabled": False}}))
            (self.root / "web").mkdir(exist_ok=True)
            (self.root / "web/vercel.json").write_bytes(canonical({"git": {"deploymentEnabled": False}}))
            (self.root / ".gitattributes").write_text("state/objects/* -text\n")
            self._git("add", "--all")
            changed = self._git("diff", "--cached", "--quiet", check=False).returncode
            if changed:
                self._git("commit", "-m", "data(archive): retain evidence " + digest(manifest))
                pushed = self._push_with_retry()
                if pushed.returncode:
                    raise ConflictError("ARCHIVE_PUSH_REJECTED_RETRY_AFTER_RESTORE")
            commit = self._git("rev-parse", "HEAD").stdout.decode().strip()
            return {"commit": commit, "parentCommit": parent, "manifestSha256": digest(manifest), "files": len(files), "ref": self.remote_ref}

    @staticmethod
    def verify(root, expected_manifest=None):
        root = Path(root).resolve()
        manifest = read_manifest(root)
        if expected_manifest:
            require(digest(manifest) == expected_manifest, "Remote archive root differs")
        for item in manifest["files"]:
            key = item["key"]
            require(key.startswith("state/") and ".." not in Path(key).parts, "Archive path escapes state")
            path = root / key
            require(not path.is_symlink() and path.resolve().is_relative_to(root), "Archive symlink prohibited")
            sha, size = _digest_file(path)
            require(sha == item["sha256"] and size == item["bytes"], "Remote archive integrity mismatch")
            if key.startswith("state/objects/"):
                require(Path(key).name == sha, "Remote content address differs")
        return manifest

    def restore(self, destination, expected_commit=None, expected_manifest=None):
        parent = self._open()
        require(parent is not None, "No remote archive exists")
        if expected_commit:
            require(parent == expected_commit, "Remote archive commit differs from pinned receipt")
        manifest = self.verify(self.root, expected_manifest)
        destination = Path(destination).resolve()
        require(not destination.exists() or not any(destination.iterdir()), "Restore destination must be empty")
        # Hard links, not copies: the archive is 2.6 GB and growing, and a second
        # full copy filled the runner's disk on November 5. Every store write
        # makes a new file (temporary file, then link or rename), and push()
        # replaces a changed mirror file instead of writing into it, so the two
        # trees never change each other's bytes.
        def link_or_copy(source, target):
            try:
                os.link(source, target)
            except OSError:
                shutil.copy2(source, target)
            return target
        shutil.copytree(self.root / "state", destination, dirs_exist_ok=True, copy_function=link_or_copy)
        return {"commit": parent, "manifestSha256": digest(manifest), "files": len(manifest["files"])}
