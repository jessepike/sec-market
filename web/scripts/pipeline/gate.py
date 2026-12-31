#!/usr/bin/env python3
"""Rebuild a candidate from archived receipts and test its exact static payload.

Runs on a fresh GitHub-hosted worker. It invokes no model, handles no Vercel
credential and cannot promote a deployment. The publisher later verifies the
GitHub run identity and the downloaded artifact's own GitHub digest.
"""
import argparse
import json
import os
import re
import subprocess
import sys
import time
from contextlib import contextmanager
from pathlib import Path

from artifacts import build_artifact, unpack, inventory
from contracts import canonical, digest, instant, require, utcnow, validate_contract
from contract_reuse import newly_refused
from snapshot import build_snapshot, collector_continuity
from storage import LocalStore
from validation import reconcile


@contextmanager
def stage(name):
    """Print how long a gate stage took, so a slow gate shows which stage grew."""
    started = time.monotonic()
    try:
        yield
    finally:
        print(f"gate-timing {name} {time.monotonic() - started:.1f}s", file=sys.stderr, flush=True)


def prepare_corrections(repo, store, contract, coverage, previous_bundle=None, now=None):
    """Replay real archived admissions before any application build command."""
    from corrections import load_policy, project_bundle
    context = load_policy(repo, contract)
    latest = store.read("heads/correction-collection.json")
    require(latest and latest.get("runId") == coverage["runId"], "CURRENT_CORRECTION_COLLECTION_REQUIRED")
    outcome = json.loads(store.get(latest["outcome"]))
    require(outcome.get("runId") == coverage["runId"] and outcome.get("policySha256") == context["policySha256"],
            "CORRECTION_COLLECTION_POLICY_OR_RUN_DIFFERS")
    moment = now or utcnow()
    bundle = project_bundle(repo, store, contract, outcome, previous_bundle=previous_bundle, publication_at=moment)
    old_ids = {group["id"] for group in (previous_bundle or {}).get("groups", [])}
    raw = (json.dumps(bundle, indent=2, ensure_ascii=False) + "\n").encode()
    seal = {"schemaVersion": 1, "fileSha256": digest(raw), "policySha256": context["policySha256"],
            "groupIds": [group["id"] for group in bundle["groups"]],
            "targetIds": [target["targetId"] for group in bundle["groups"] for target in group["targets"]],
            "newGroupIds": [group["id"] for group in bundle["groups"] if group["id"] not in old_ids],
            "publicationDate": moment[:10]}
    target = repo / "web/src/data/generated/factualCorrections.json"
    target.write_bytes(raw)
    target.with_suffix(".seal.json").write_bytes(canonical(seal))
    return seal


def rehearsal_contract(repo, store):
    """Let a rehearsal test candidate code when the candidate also changes the contract.

    The archived run was planned under one contract, and reconciliation refuses any
    other. A rehearsal therefore rebuilds with the archived contract in the worker's
    own checkout. It reports the substitution and can never produce a release receipt.
    """
    latest = store.read("heads/latest-run.json")
    require(latest is not None, "No archived collection receipt")
    coverage = json.loads(store.get(latest["receipt"]))
    plan = store.read(f"runs/{coverage['runId']}/plan.json")
    require(plan is not None, "REHEARSAL_ARCHIVED_PLAN_MISSING")
    path = repo / "contracts/market.json"
    candidate_contract = json.loads(path.read_text())
    candidate = digest(candidate_contract)
    if candidate == plan["contractSha256"]:
        return {"substituted": False, "candidateContractSha256": candidate, "archivedContractSha256": candidate}
    archived = store.read(f"contracts/{plan['contractSha256']}.json")
    require(archived is not None and digest(archived) == plan["contractSha256"], "REHEARSAL_ARCHIVED_CONTRACT_MISSING")
    # The rest of the rehearsal uses the archived contract, so check here that
    # retained reviews still carry over to the candidate. On Dec 1 a contract
    # change that passed every check stopped both collections (contract_reuse.py).
    regressions = newly_refused(store.root / "contracts", archived, candidate_contract)
    if regressions:
        print(json.dumps({"contractReuseRegressions": {k: v[:20] for k, v in regressions.items()}}), file=sys.stderr, flush=True)
    require(not regressions, "REHEARSAL_CONTRACT_REFUSES_RETAINED_REVIEWS")
    path.write_text(json.dumps(archived, indent=2, ensure_ascii=False) + "\n")
    # The roster transition and the correction policy stamp are paired with the
    # contract they were made from (Nov 14: "Correction build policy manifest differs").
    # The roster transition is paired with the contract it maps from. A candidate that
    # adds sources also extends this file, and the extended chain no longer maps the
    # archived contract (Nov 14: QUALIFICATION_PREDECESSOR_SCHEMA_INVALID). Rehearse
    # with the transition file that was committed beside the archived contract.
    restored = restore_paired_files(repo, plan["contractSha256"])
    return {"substituted": True, "candidateContractSha256": candidate, "archivedContractSha256": plan["contractSha256"],
            "restoredFrom": restored}


DISCOVERY_PARSER_FILES = ("web/scripts/pipeline/discovery.py", "web/scripts/pipeline/*_press_list.py")


def rehearsal_parser_changes(repo, store, run_id):
    """Name the archived collection's code revision if the candidate changed a discovery parser since.

    The archive's receipts were discovered by the parser on main at collection time. A
    candidate that fixes a parser replays them differently, so its rehearsal could never
    pass until main collects with the fix (Nov 19-21, Barracuda 7bfb81a). In that case
    only, the rehearsal tolerates and reports replay differences. The release gate keeps
    the strict replay.
    """
    runs = sorted((store.root / "ci/collection-runs").glob("*.json"))
    revisions = {json.loads(path.read_text()).get("appRevision") for path in runs
                 if json.loads(path.read_text()).get("runId") == run_id}
    revisions.discard(None)
    if len(revisions) != 1:
        return None
    revision = revisions.pop()
    changed = subprocess.run(["git", "-C", str(repo), "diff", "--quiet", revision, "HEAD", "--", *DISCOVERY_PARSER_FILES],
                             capture_output=True)
    return revision if changed.returncode == 1 else None


PAIRED_CONTRACT_FILES = ("contracts/roster-transition.json", "web/src/data/tracker/factualCorrectionPolicy.json")


def restore_paired_files(repo, contract_sha, depth=300):
    """Restore the contract's paired files from the newest commit whose contract has this digest."""
    run = lambda *a: subprocess.run(["git", "-C", str(repo), *a], capture_output=True, check=True).stdout
    try:
        commits = run("log", f"-{depth}", "--format=%H", "--", "contracts/market.json").decode().split()
    except (subprocess.CalledProcessError, OSError):
        return None  # no history (a plain checkout): rehearse with the candidate's paired files
    for commit in commits:
        try:
            body = run("show", f"{commit}:contracts/market.json")
        except subprocess.CalledProcessError:
            continue
        if digest(json.loads(body)) != contract_sha:
            continue
        for name in PAIRED_CONTRACT_FILES:
            try:
                (repo / name).write_bytes(run("show", f"{commit}:{name}"))
            except subprocess.CalledProcessError:
                (repo / name).unlink(missing_ok=True)
        return commit
    require(False, "REHEARSAL_ARCHIVED_CONTRACT_COMMIT_MISSING")


FED_H10_JPY_URL = "https://www.federalreserve.gov/releases/h10/hist/dat00_ja.htm"


def release_pages(verified, registrations, store):
    """Archived PR Newswire release pages, for the non-SEC results refresh (SEC-080), and the
    archived Federal Reserve H.10 yen table its dollar conversion is computed from (D-168).

    Only registered `release_distribution` sources, and only bytes this collection archived
    (a 304 carries the earlier body). The index page is judged by age like an SEC response;
    an article is a fixed document, checked by its hash alone (sec-cache-fetch.mjs).
    """
    pages = {}
    for receipt in verified["receipts"]:
        source = registrations.get(receipt["sourceId"], {})
        rates = source.get("url") == FED_H10_JPY_URL and source.get("kind") == "citation"
        if not rates and (source.get("family") != "release_distribution" or source.get("allowedHosts") != ["www.prnewswire.com"]):
            continue
        for oid in receipt["observationIds"]:
            observed = store.read(f"observations/{oid}.json")
            if not observed or observed.get("httpStatus") not in (200, 304) or not observed.get("body"):
                continue
            url = observed["requestedUrl"]
            if not (url == FED_H10_JPY_URL if rates else url.startswith("https://www.prnewswire.com/")):
                continue
            store.get(observed["body"])
            entry = {"path": str(store._path(observed["body"]["key"])), "sha256": observed["body"]["sha256"],
                     "checkedAt": observed["fetchedAt"], "contentType": observed.get("contentType", "text/html"),
                     "document": url != source["url"]}
            if rates:
                # The reader proves a quarter is complete in the table itself, so its age does not matter.
                entry["rates"] = True
            if url not in pages or instant(entry["checkedAt"]) > instant(pages[url]["checkedAt"]):
                pages[url] = entry
    return pages


def prepare_data(repo, store, destination, now=None):
    contract = validate_contract(json.loads((repo / "contracts/market.json").read_text()))
    latest = store.read("heads/latest-run.json")
    require(latest is not None, "No archived collection receipt")
    coverage = json.loads(store.get(latest["receipt"]))
    plan = store.read(f"runs/{coverage['runId']}/plan.json")
    archived = [store.read(f"runs/{coverage['runId']}/attempts/{r['attemptId']}.json") for r in coverage["receipts"]]
    require(archived == coverage["receipts"], "Worker summary differs from archived receipts")
    with stage("reconcile"):
        moment = now or utcnow()
        verified = reconcile(plan, archived, contract, moment, store)
    # One receipt verification per process, shared by continuity and the snapshot.
    memo = {}
    collector=store.read('heads/dailySnapshot.json') or store.read('heads/cloud-snapshot.json')
    require(collector is not None, 'Archived collector continuity missing')
    with stage("collector-continuity"):
        continuity=collector_continuity(collector,contract,coverage,store,memo)
    previous = json.loads((repo / "web/src/data/generated/dailyMarket.json").read_text())
    previous_corrections = None
    production = store.read("heads/production.json")
    if production and not production.get("legacyBaseline"):
        from vercel import VercelAdapter
        saved = store.read(f"releases/{production['releaseId']}.json")
        require(saved is not None, "Previous published release missing")
        from publication import verify_acknowledgement
        verify_acknowledgement(saved["manifest"], VercelAdapter._get("https://securitymarketpulse.com", "/deployment-receipt.json"))
        previous = json.loads(store.get(saved["manifest"]["snapshot"]))
        prior_artifact = saved["manifest"]["artifact"]
        files = unpack(store.get(prior_artifact["archive"]))
        require(digest(inventory(files)) == prior_artifact["sha256"], "Published baseline payload differs")
        # Compare with what is actually deployed, rather than main's older
        # committed data, when deciding whether a certified value changed.
        (repo / "web/src/data/generated/certifiedCoverage.json").write_bytes(files["static/certified-coverage.json"])
        if "static/factual-corrections.json" in files:
            previous_corrections = json.loads(files["static/factual-corrections.json"])
    if (repo / "contracts/factual-corrections.json").exists():
        with stage("corrections"):
            # The published bundle was checked when that release's gate ran, after
            # the collection finished; a replay must not be earlier than that.
            corrections_at = now
            if now and previous_corrections and previous_corrections.get("checkedAt"):
                corrections_at = max(now, previous_corrections["checkedAt"], key=instant)
            prepare_corrections(repo, store, contract, coverage, previous_bundle=previous_corrections, now=corrections_at)
    # `verified` is this process's own reconcile() of the archived receipts, a few
    # lines above. Letting build_snapshot reconcile the same receipts again took
    # about 6.5 of the gate's 20 minutes on Nov 17 (rehearsal 44115789813).
    with stage("snapshot"):
        snapshot = build_snapshot(contract, plan, verified, store, moment, previous=previous,continuity=continuity,
                                  reconciled_here=True, memo=memo)
    raw = (json.dumps(snapshot, indent=2, ensure_ascii=False) + "\n").encode()
    target = repo / "web/src/data/generated/dailyMarket.json"
    target.write_bytes(raw)
    target.with_suffix(".seal.json").write_bytes(canonical({"schemaVersion": 1, "fileSha256": digest(raw), "runId": snapshot["runId"], "contractSha256": digest(contract)}))
    sources = {}
    registrations = {s["id"]: s for s in contract["sources"]}
    for receipt in verified["receipts"]:
        if receipt["outcome"] not in ("updated", "checked_no_change"):
            continue
        source = registrations.get(receipt["sourceId"], {})
        if source.get("kind") not in ("sec_facts", "sec_submissions", "sec_documents"):
            continue
        for oid in receipt["observationIds"]:
            observed = store.read(f"observations/{oid}.json")
            store.get(observed["body"])
            sources[observed["requestedUrl"]] = {"path": str(store._path(observed["body"]["key"])), "sha256": observed["body"]["sha256"], "checkedAt": observed.get("verifiedAt", observed["fetchedAt"]), "contentType": observed.get("contentType", "application/json")}
    cache = destination / "sec-cache.json"
    sec_manifest = {"overdueHours": contract["schedule"]["overdueHours"], "sources": sources,
                    "releasePages": release_pages(verified, registrations, store)}
    if now:
        # Rehearsal only: judge archived SEC ages at the replay time, as the
        # release gate did, not at the wall clock (sec-cache-fetch.mjs).
        sec_manifest["replayAt"] = now
    cache.write_bytes(canonical(sec_manifest))
    return contract, verified, snapshot, raw, cache, latest["receipt"]["sha256"]


def generated_bundle(repo):
    """The tested build inputs, so the preview branch can show the accepted data.

    Fixed member order and timestamps make the bytes reproducible. The preview
    copy is a convenience; production is still built only from the gate's build.zip.
    """
    import io
    import zipfile
    folder = repo / "web/src/data/generated"
    output = io.BytesIO()
    with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as bundle:
        for path in sorted(folder.glob("*.json")):
            info = zipfile.ZipInfo(path.name, date_time=(1980, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            bundle.writestr(info, path.read_bytes())
    return output.getvalue()


TAP_NOT_OK = re.compile(r"^\s*not ok \d+ ")
FAILURE_LINE = re.compile(r"(✘|\bFAIL\b|ERROR:|Error:|AssertionError|^not ok|Expected|Received|\d+\) \[|ERR!|Traceback|> \d+ \|)")


def failure_excerpt(name, body, context=200):
    """Failure lines plus the last lines of a failed check's log, bounded."""
    lines = body.decode("utf8", errors="replace").splitlines()
    hits, keep = [], 0
    for line in lines:
        # node:test writes the failing assertion's message in the YAML block after an
        # indented "not ok" subtest line (Dec 31 showed only "not ok 230" and no reason).
        if TAP_NOT_OK.match(line):
            keep = 14
        if keep or FAILURE_LINE.search(line):
            hits.append(line)
        keep = max(0, keep - 1)
    hits = hits[:90]
    tail = lines[-40:]
    return "\n".join([f"::group::Gate check {name} failed", *[line[:context] for line in hits], "--- last lines ---",
                      *[line[:context] for line in tail], "::endgroup::"])


def run_gate(repo, store, destination, github_run_id, app_revision, rehearsal=False):
    destination.mkdir(parents=True, exist_ok=True)
    substitution = rehearsal_contract(repo, store) if rehearsal else None
    parser_revision = None
    replay_at = None
    if rehearsal:
        latest = store.read("heads/latest-run.json")
        if latest is not None:
            archived_coverage = json.loads(store.get(latest["receipt"]))
            parser_revision = rehearsal_parser_changes(repo, store, archived_coverage["runId"])
            # Replay as of the newest good collection, as its release gate did. With
            # the real clock, a rehearsal went red ("Retained latest transport is
            # stale or future") once that collection was more than 30 hours old,
            # so after one failed day no fix could pass its rehearsal (Dec 1).
            replay_at = archived_coverage["checkedAt"]
        if parser_revision:
            import retained_audit
            retained_audit.REHEARSAL_PARSER_CHANGES = []
    with stage("prepare-data"):
        if rehearsal and os.environ.get("SMP_REHEARSAL_PROFILE") == "1":
            # Profiling the data rebuild (97% of gate time on Nov 17) shows the slow
            # functions in the job log, but cProfile slows it by about a quarter: on a
            # slow runner the Dec 2 rehearsal 46770097036 hit its 90-minute limit in
            # the snapshot step. Opt in with SMP_REHEARSAL_PROFILE=1.
            import cProfile
            import pstats
            profiler = cProfile.Profile()
            result = profiler.runcall(prepare_data, repo, store, destination, now=replay_at)
            pstats.Stats(profiler, stream=sys.stderr).sort_stats("cumulative").print_stats(35)
            pstats.Stats(profiler, stream=sys.stderr).sort_stats("tottime").print_stats(25)
            sys.stderr.flush()
        elif rehearsal:
            result = prepare_data(repo, store, destination, now=replay_at)
        else:
            result = prepare_data(repo, store, destination)
        contract, coverage, snapshot, raw, cache, collection_hash = result
    env = dict(os.environ, VERCEL_GIT_COMMIT_SHA=app_revision)
    if substitution and substitution["substituted"]:
        # The checkout now holds the archived contract, which predates suppliers the
        # candidate adds through onboarding (Nov 21, D-155). Tests that tie onboarding
        # seed records to the contract read this flag. The release gate never sets it.
        env["SMP_REHEARSAL_CONTRACT_SUBSTITUTED"] = "1"
    checks, logs = {}, []
    for name in ("refresh:edgar", "refresh:filing-events", "certify:sec", "test"):
        child_env = dict(env)
        imports = []
        if name != "test":
            child_env["SMP_SEC_CACHE_MANIFEST"] = str(cache)
            imports.append("--import=" + str(repo / "web/scripts/pipeline/sec-cache-fetch.mjs"))
        if rehearsal and replay_at:
            # Read the clock as of the replayed collection (rehearsal-clock.mjs). The
            # release gate never sets this and keeps the real clock.
            child_env["SMP_REHEARSAL_NOW"] = replay_at
            imports.append("--import=" + str(repo / "web/scripts/pipeline/rehearsal-clock.mjs"))
        if imports:
            child_env["NODE_OPTIONS"] = " ".join(imports)
        log = destination / (name.replace(":", "-") + ".log")
        with log.open("wb") as output, stage(name):
            result = subprocess.run(["npm", "run", name], cwd=repo / "web", env=child_env, stdout=output, stderr=output, timeout=1800)
        if result.returncode != 0:
            # The repair loop reads the job log, not the uploaded artifact (the
            # cloud sandbox cannot download artifacts). Name the failing check.
            print(failure_excerpt(name, log.read_bytes()), file=sys.stderr, flush=True)
        require(result.returncode == 0, f"RELEASE_GATE_FAILED_{name}")
        body = log.read_bytes()
        checks[name] = {"result": "pass", "logSha256": digest(body)}
        logs.append(body.decode("utf8", errors="replace"))
    tested = "\n".join(logs)
    counts = re.findall(r"# tests (\d+)|Ran (\d+) tests|\b(\d+) passed\b", tested)
    executed = sum(int(n) for groups in counts for n in groups if n)
    require(executed > 0, "Passing test output contains no executed tests")
    coverage_sec = json.loads((repo / "web/src/data/generated/certifiedCoverage.json").read_text())
    proof = json.loads((repo / "web/src/data/generated/certifiedVerification.json").read_text())
    require(coverage_sec["state"] == "complete", "SEC certification incomplete")
    if rehearsal:
        # A rehearsal proves the candidate code can rebuild and pass. It writes no
        # gate receipt, build or release input, so nothing can publish from it.
        receipt = {"result": "rehearsal_pass", "executedTests": executed, "checks": checks, "githubRunId": github_run_id,
                   "appRevision": app_revision, "runId": coverage["runId"], "contract": substitution}
        if parser_revision:
            import retained_audit
            receipt["parserChanges"] = {"archivedRevision": parser_revision,
                                        "replayDiffers": sorted(set(retained_audit.REHEARSAL_PARSER_CHANGES))}
            print(json.dumps({"rehearsalParserChanges": receipt["parserChanges"]}), file=sys.stderr, flush=True)
        (destination / "rehearsal-receipt.json").write_bytes(canonical(receipt))
        cache.unlink()
        print(json.dumps({"result": "rehearsal_pass", "executedTests": executed, "contractSubstituted": substitution["substituted"]}))
        return receipt
    snapshot_ref = store.put(raw)
    cohort = next(c for c in contract["certifiedCohorts"] if c["id"] == "sec")
    snapshot_ref.update(contractSha256=digest(contract), allChangedClaimsVerified=True,
                        secCertification={"required": len(cohort["supplierIds"])*len(cohort["claimGroups"]), "verified": len(proof["verifiedClaims"]), "drift": 0,
                                          "runId": coverage["runId"], "claimKeys": [p["key"] for p in proof["verifiedClaims"]]})
    correction_path = repo / "web/src/data/generated/factualCorrections.json"
    correction_proof = None
    if (repo / "contracts/factual-corrections.json").exists():
        correction_proof = json.loads(correction_path.with_suffix(".seal.json").read_text())
        require(correction_proof["fileSha256"] == digest(correction_path.read_bytes()), "CORRECTION_PROJECTION_CHANGED_DURING_GATE")
        require((repo / "web/dist/factual-corrections.json").read_bytes() == correction_path.read_bytes(), "CORRECTION_PUBLIC_EXPORT_DIFFERS")
        snapshot_ref["factualCorrections"] = correction_proof
    with stage("artifact"):
        artifact = build_artifact(store, repo / "web/dist", json.loads((repo / "web/vercel.json").read_text()))
    receipt = {"result": "pass", "executedTests": executed, "checks": checks, "githubRunId": github_run_id,
               "appRevision": app_revision, "snapshotSha256": snapshot_ref["sha256"], "artifactSha256": artifact["sha256"],
               "runId": coverage["runId"], "contractSha256": digest(contract), "coverageSha256": digest(coverage),
               "collectionReceiptSha256": collection_hash,
               "archiveCommit": os.environ.get("SMP_ARCHIVE_COMMIT"), "archiveManifestSha256": os.environ.get("SMP_ARCHIVE_MANIFEST_SHA256")}
    if correction_proof:
        receipt["factualCorrections"] = correction_proof
    generated = generated_bundle(repo)
    receipt["generatedSha256"] = digest(generated)
    (destination / "generated.zip").write_bytes(generated)
    (destination / "gate-receipt.json").write_bytes(canonical(receipt))
    (destination / "build.zip").write_bytes(store.get(artifact["archive"]))
    (destination / "snapshot.json").write_bytes(raw)
    (destination / "release-input.json").write_bytes(canonical({"artifact": artifact, "snapshot": snapshot_ref, "coverage": coverage}))
    # All downloadable files carry independent hashes in this exact test receipt.
    for path in (cache,):
        path.unlink()
    print(json.dumps({"result": "pass", "executedTests": executed, "artifactSha256": artifact["sha256"], "snapshotSha256": snapshot_ref["sha256"]}))
    return receipt


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", required=True)
    parser.add_argument("--state", required=True)
    parser.add_argument("--destination", required=True)
    parser.add_argument("--rehearsal", action="store_true",
                        help="test candidate code against the archived run; writes only rehearsal-receipt.json")
    args = parser.parse_args()
    try:
        run_gate(Path(args.repo).resolve(), LocalStore(args.state), Path(args.destination).resolve(), int(os.environ["GITHUB_RUN_ID"]), os.environ["GITHUB_SHA"],
                 rehearsal=args.rehearsal)
    except (ValueError, OSError, RuntimeError, subprocess.SubprocessError) as error:
        print(json.dumps({"ok": False, "reason": str(error)[:180]}), file=sys.stderr)
        raise SystemExit(2)
