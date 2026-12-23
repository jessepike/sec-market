#!/usr/bin/env python3
"""Independent GitHub-side probe for a worker that runs outside GitHub.

Read a pinned archive ref and actual production receipts. No model, worker
filesystem, Vercel secret or third-party notification service is required.
"""
import argparse
import json
import os
import re
import subprocess
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "web/scripts/pipeline"))
from contracts import canonical, digest, instant, plan_run, require, utcnow, valid_hash
sys.path.insert(0, str(ROOT / "ops/ci"))
import timer
from publication import health, verify_acknowledgement
from provenance import GitHubAuthority
from archive import EVIDENCE_REMOTE

REPO = "jessepike/sec-market"
TITLE = "Daily pipeline needs attention"
WATCHDOG_ANNOTATION = "pipeline-watchdog"
PUBLIC_COVERAGE_URL = "https://securitymarketpulse.com/daily-coverage.json"
PUBLIC_COVERAGE_PATH = "static/daily-coverage.json"
DEFAULT_PUBLIC_BYTES = 1_000_000
MAX_COVERAGE_BYTES = 40_000_000
KNOWN_GAPS_PATH = ROOT / "ops/watchdog/known-gaps.json"
# D-143: these reasons describe coverage the pipeline was never built to reach
# (unregistered source families, the review backlog, withheld claims). They stay
# in every receipt and in the issue body, but only a change raises the alert.
TRACKED_REASON = re.compile(r"(PUBLIC_)?(DAILY_INTAKE_INCOMPLETE|PROCESSING_PENDING_\d+|PROCESSING_HELD_\d+"
                            r"|HISTORICAL_REVIEW_PENDING_\d+|COVERAGE_INCOMPLETE_OR_OVERDUE)"
                            r"|OVERDUE_OR_INCOMPLETE_COVERAGE|HELD_CLAIMS_\d+"
                            r"|CONTRACT_NOT_YET_COLLECTED|PUBLISH_PENDING")
# The publisher normally deploys a collection within two hours. Until then the
# live site still shows the previous one, which is expected, not a fault.
PUBLISH_GRACE_HOURS = 6


def newly_reviewed(coverage, previous):
    """Pages reviewed since the previous run, summed per source; None without per-source counts."""
    def counts(receipt):
        out = {}
        for row in receipt.get("tasks", []):
            value = (row.get("processing") or {}).get("reviewedDocuments")
            if type(value) is int and row.get("sourceId"):
                out[row["sourceId"]] = value
        return out
    now, before = counts(coverage), counts(previous)
    if not now or not before:
        return None
    return sum(max(0, value - before.get(source, 0)) for source, value in now.items())

def collected_contract(main_contract, read_archive, changed_at, now, overdue_hours):
    """Judge the archive under the contract it was collected with.

    When main gets a new contract, the newest collection still carries the old
    one until the next run. Comparing it with main's contract turned every
    contract change into a red run (Dec 1: COVERAGE_CONTRACT_DIFFERS and five
    more). Returns (contract, reason): no reason when they match, a tracked
    CONTRACT_NOT_YET_COLLECTED while the change is younger than one collection
    window, and NEW_CONTRACT_NOT_COLLECTED once a run should have used it.
    """
    latest = read_archive("heads/latest-run.json")
    coverage = read_archive(latest["receipt"]["key"], reference=latest["receipt"])
    collected = coverage.get("contractSha256")
    if collected == digest(main_contract):
        return main_contract, None
    archived = read_archive(f"contracts/{collected}.json")
    require(type(archived) is dict and digest(archived) == collected, "COLLECTED_CONTRACT_MISSING_OR_ALTERED")
    age = (instant(now) - instant(changed_at)).total_seconds()/3600 if changed_at else None
    if age is not None and 0 <= age <= overdue_hours:
        return archived, "CONTRACT_NOT_YET_COLLECTED"
    return archived, "NEW_CONTRACT_NOT_COLLECTED"


def contract_changed_at(authority):
    try:
        commits = authority._api("commits?sha=main&path=contracts/market.json&per_page=1")
        return commits[0]["commit"]["committer"]["date"] if commits else None
    except (AttributeError, ValueError, OSError, KeyError, IndexError, TypeError, subprocess.SubprocessError):
        return None


def _original_plan(contract, coverage, read_archive=None, plan=None):
    require(type(coverage) is dict and valid_hash(coverage.get("runId")), "COVERAGE_RUN_ID_INVALID")
    if read_archive is not None:
        plan = read_archive("runs/" + coverage["runId"] + "/plan.json")
    require(type(plan) is dict and isinstance(plan.get("scheduledAt"), str)
            and (plan.get("previousRunId") is None or valid_hash(plan["previousRunId"])),
            "ORIGINAL_COVERAGE_PLAN_REQUIRED")
    reconstructed = plan_run(contract, plan["scheduledAt"], plan.get("previousRunId"))
    require(digest(plan) == digest(reconstructed) and coverage["runId"] == plan["runId"]
            and coverage.get("contractSha256") == plan["contractSha256"]
            and coverage.get("inventorySha256") == plan["inventorySha256"]
            and instant(plan["scheduledAt"]) <= instant(coverage["checkedAt"])
            and ("scheduledAt" not in coverage or coverage["scheduledAt"] == plan["scheduledAt"]),
            "ORIGINAL_COVERAGE_PLAN_BINDING_DIFFERS")
    return plan


def separate_health(contract, coverage, public=False, *, read_archive=None, plan=None):
    """Keep intake alarms and document backlog visible under the accepted policy."""
    if contract.get('collection', {}).get('mode') != 'daily_intake_with_separate_history':
        return [], {}
    try:
        from contracts import require
        measure = 'daily_source_intake_v2'
        require(coverage.get('schemaVersion') == 2 and coverage.get('measure') == measure,
                'Separate coverage version differs')
        intake = coverage['intake']
        require(intake.get('evaluated') is True and intake.get('status') == 'collected', 'Intake is uncollected')
        for field in ('successfulTasks', 'requiredTasks'):
            require(type(coverage[field]) is int and coverage[field] >= 0, 'Invalid intake count')
        require(0 <= coverage['successfulTasks'] <= coverage['requiredTasks'] and coverage['requiredTasks'] > 0,
                'Impossible intake count')
        require(type(coverage['complete']) is bool and coverage['complete'] == (coverage['successfulTasks'] == coverage['requiredTasks']),
                'False intake completeness')
        require(all(intake[field] == coverage[field] for field in ('successfulTasks', 'requiredTasks', 'gapTaskIds', 'complete'))
                and intake.get('measure') == measure, 'Separate intake aliases differ')
        rows = coverage['sources' if public else 'tasks']
        require(isinstance(rows, list)
                and len({row['taskId'] for row in rows}) == len(rows), 'Separate task inventory differs')
        good_all = {row['taskId'] for row in rows if row.get('intakeOutcome') == 'checked'}
        require(all(row.get('outcome') == row.get('intakeOutcome') and row.get('intakeOutcome') in ('checked', 'not_checked', 'blocked', 'failed') for row in rows),
                'Separate task outcome differs')
        require(isinstance(coverage['gapTaskIds'], list)
                and len(coverage['gapTaskIds']) == len(set(coverage['gapTaskIds'])), 'Separate task gaps are invalid')
        original = _original_plan(contract, coverage, read_archive, plan)
        expected = {task['taskId']: task for task in original['tasks']}
        require(set(expected) == {row['taskId'] for row in rows}, 'Separate planned inventory differs')
        required = {task['taskId'] for task in expected.values() if task['required']}
        good = good_all & required
        require(coverage['requiredTasks'] == len(required), 'Separate required denominator differs')
        require(type(coverage['successfulTasks']) is int and len(good) == coverage['successfulTasks'],
                'Separate intake success differs')
        require(set(coverage['gapTaskIds']) == required - good, 'Separate intake gaps differ')
        sources = {source['id']: source for source in contract['sources']}
        for row in rows:
            task = expected[row['taskId']]
            # Public coverage serializes an unbound source as an empty string;
            # the contract planner represents the same value as None.
            raw_source_id = row.get('sourceId')
            require('sourceId' in row and 'supplierId' in row
                    and (raw_source_id is None or isinstance(raw_source_id, str)),
                    'Separate task subject fields missing or malformed')
            source_id = raw_source_id or None
            require(source_id == task['sourceId'] and row.get('supplierId') == task['supplierId'], 'Separate source identity differs')
            if row['taskId'] in good:
                require(sources.get(task['sourceId'], {}).get('registration') == 'verified', 'Unverified intake success')
        if not public:
            receipts = {receipt['taskId']: receipt for receipt in coverage['receipts']}
            require(len(receipts) == len(coverage['receipts']) and set(receipts) == set(expected), 'Raw receipt inventory differs')
            for row in rows:
                receipt = receipts[row['taskId']]
                require(row.get('processingOutcome') == receipt.get('outcome'), 'Raw processing outcome differs')
                discovered, observation_ids = receipt.get('discoveryComplete'), receipt.get('observationIds')
                require(type(discovered) is bool and isinstance(observation_ids, list)
                        and all(isinstance(value, str) and value for value in observation_ids),
                        'Invalid raw discovery receipt')
                if row['taskId'] in good:
                    require(discovered and bool(observation_ids),
                            'Checked intake lacks complete raw discovery')
        summaries = {}
        for kind in ('processing', 'historicalReview'):
            fields = ['inventoryDocuments', 'reviewedDocuments', 'pendingDocuments', 'heldDocuments']
            if kind == 'processing': fields += ['changedDocuments', 'unknownDateDocuments']
            for value in [coverage[kind]] + [row[kind] for row in rows]:
                require(value.get('evaluated') is not False and all(type(value[field]) is int and value[field] >= 0 for field in fields), 'Invalid progress counters')
                require(value['inventoryDocuments'] == value['reviewedDocuments'] + value['pendingDocuments'] and value['heldDocuments'] <= value['reviewedDocuments'], 'Invalid review partition')
                if kind == 'processing':
                    require(value['changedDocuments'] + value['unknownDateDocuments'] <= value['inventoryDocuments'], 'Invalid document classification')
                    require(all(extra not in value or (type(value[extra]) is int and value[extra] >= 0)
                                for extra in ('archivedDocuments', 'notAboutSupplierDocuments')) and
                            value.get('notAboutSupplierDocuments', 0) <= value['reviewedDocuments'], 'Invalid archive or exclusion counters')
                complete = value['pendingDocuments'] == 0 and (kind != 'processing' or value['heldDocuments'] == 0)
                require(type(value['complete']) is bool and value['complete'] == complete, 'False progress completeness')
            require(all(coverage[kind][field] == sum(row[kind][field] for row in rows) for field in fields), 'Progress aggregate differs')
            summaries[kind] = coverage[kind]
        reasons = []
        if not coverage['complete']: reasons.append('DAILY_INTAKE_INCOMPLETE')
        processing = summaries['processing']
        if processing['pendingDocuments']: reasons.append('PROCESSING_PENDING_' + str(processing['pendingDocuments']))
        if processing['heldDocuments']: reasons.append('PROCESSING_HELD_' + str(processing['heldDocuments']))
        historical = summaries['historicalReview']
        if historical['pendingDocuments']: reasons.append('HISTORICAL_REVIEW_PENDING_' + str(historical['pendingDocuments']))
        return reasons, {'coverageMeasure': measure, **summaries}
    except (ValueError, KeyError, TypeError, OSError, subprocess.SubprocessError):
        return ['SEPARATE_COVERAGE_INVALID_OR_UNCOLLECTED'], {'expectedCoverageMeasure': 'daily_source_intake_v2'}


EVIDENCE_REF = "refs/archive/market-evidence"
# Commits of evidence history fetched for the probe. Each daily run writes about
# 20 archive commits; previous_day_coverage needs an earlier day's run.
EVIDENCE_DEPTH = 120
_evidence_root = None


def _evidence_git(*args):
    """Read the private evidence repository through a shallow, blobless mirror.

    The archive lives in its own private repository while this one is public;
    the runner reaches it over SSH with the deploy key ops/ci/evidence_key.sh
    installs. Blobs are fetched lazily, only for the files the probe reads.
    """
    global _evidence_root
    if _evidence_root is None:
        import tempfile
        root = Path(tempfile.mkdtemp(prefix="smp-watchdog-evidence-", dir=os.environ.get("RUNNER_TEMP"))) / "mirror.git"
        for command in (["init", "--bare", "--quiet", str(root)],
                        ["-C", str(root), "config", "core.repositoryformatversion", "1"],
                        ["-C", str(root), "config", "extensions.partialClone", "origin"],
                        ["-C", str(root), "remote", "add", "origin", EVIDENCE_REMOTE],
                        ["-C", str(root), "config", "remote.origin.promisor", "true"],
                        ["-C", str(root), "config", "remote.origin.partialclonefilter", "blob:none"],
                        ["-C", str(root), "fetch", "--quiet", "--no-tags", "--filter=blob:none", "--depth", str(EVIDENCE_DEPTH),
                         "origin", "+" + EVIDENCE_REF + ":" + EVIDENCE_REF]):
            done = subprocess.run(["git", *command], capture_output=True, timeout=240)
            if done.returncode:
                raise ValueError("Independent archive/API check unavailable")
        _evidence_root = root
    result = subprocess.run(["git", "-C", str(_evidence_root), *args], capture_output=True, timeout=120)
    if result.returncode:
        raise ValueError("Independent archive/API check unavailable")
    return result.stdout


def api(path, raw=False):
    """Archive reads, in the shapes of the GitHub REST paths this probe used."""
    if path == "git/ref/archive/market-evidence":
        sha = _evidence_git("rev-parse", "--verify", EVIDENCE_REF + "^{commit}").decode().strip()
        require(re.fullmatch(r"[0-9a-f]{40}", sha), "Independent archive ref is invalid")
        return {"ref": EVIDENCE_REF, "object": {"sha": sha, "type": "commit"}}
    content = re.fullmatch(r"contents/state/([A-Za-z0-9_./-]+)\?ref=([0-9a-f]{40})", path)
    if content and raw:
        key, ref = content.groups()
        require(".." not in key.split("/"), "Invalid independent archive key")
        body = _evidence_git("cat-file", "blob", ref + ":state/" + key)
        if len(body) > 40_000_000:
            raise ValueError("Health receipt exceeds byte budget")
        return body
    history = re.fullmatch(r"commits\?sha=([0-9a-f]{40})&path=([A-Za-z0-9_./-]+)&per_page=([1-9][0-9]?)", path)
    if history:
        sha, file, count = history.groups()
        listed = _evidence_git("log", "--format=%H", "-n", count, sha, "--", file).decode().split()
        return [{"sha": entry} for entry in listed]
    raise ValueError("Independent archive/API check unavailable")


def _coverage_entry(entry):
    require(type(entry) is dict and set(entry) == {"path", "sha256", "bytes"}
            and entry["path"] == PUBLIC_COVERAGE_PATH and valid_hash(entry["sha256"])
            and type(entry["bytes"]) is int and 0 < entry["bytes"] <= MAX_COVERAGE_BYTES,
            "ACCEPTED_COVERAGE_ENTRY_INVALID")
    return entry


def _accepted_release(production, manifest, contract):
    require(type(manifest) is dict and valid_hash(production.get("releaseId"))
            and production["releaseId"] == manifest.get("releaseId")
            == digest({k: v for k, v in manifest.items() if k != "releaseId"})
            and type(manifest.get("schemaVersion")) is int and manifest["schemaVersion"] == 1
            and type(production.get("sequence")) is int and production["sequence"] > 0
            and type(manifest.get("sequence")) is int and manifest["sequence"] == production["sequence"]
            and manifest.get("contractSha256") == digest(contract), "ACCEPTED_RELEASE_BINDING_DIFFERS")
    provenance = manifest.get("testProvenance")
    require(type(provenance) is dict and set(provenance) == {"githubRunId", "githubArtifactId"}
            and all(type(value) is int and value > 0 for value in provenance.values())
            and valid_hash(manifest.get("testReceiptSha256"))
            and type(manifest.get("snapshot")) is dict and valid_hash(manifest["snapshot"].get("sha256")),
            "ACCEPTED_RELEASE_PROVENANCE_INVALID")


def _accepted_coverage_inventory(manifest, test, read_archive):
    """Use only the exact inventory committed by the already verified gate."""
    artifact, provenance = manifest.get("artifact"), manifest.get("testProvenance")
    require(type(test) is dict and type(artifact) is dict and valid_hash(artifact.get("sha256"))
            and type(provenance) is dict and set(provenance) == {"githubRunId", "githubArtifactId"}
            and all(type(provenance[k]) is int and provenance[k] > 0 and test.get(k) == provenance[k]
                    for k in provenance)
            and test.get("artifactSha256") == artifact["sha256"]
            and test.get("appRevision") == manifest.get("appRevision")
            and test.get("snapshotSha256") == manifest.get("snapshot", {}).get("sha256")
            and test.get("runId") == manifest.get("runId")
            and test.get("contractSha256") == manifest.get("contractSha256"),
            "ACCEPTED_GATE_ARTIFACT_BINDING_DIFFERS")
    reference = artifact.get("inventory")
    require(type(reference) is dict and set(reference) == {"key", "sha256", "bytes"}
            and valid_hash(reference["sha256"]) and reference["sha256"] == artifact["sha256"]
            and reference["key"] == "objects/" + reference["sha256"]
            and type(reference["bytes"]) is int and 0 < reference["bytes"] <= MAX_COVERAGE_BYTES,
            "ACCEPTED_ARTIFACT_INVENTORY_REFERENCE_INVALID")
    inventory = read_archive(reference["key"], reference=reference)
    raw = canonical(inventory)
    require(type(inventory) is list and len(raw) == reference["bytes"]
            and digest(raw) == reference["sha256"], "ACCEPTED_ARTIFACT_INVENTORY_DIFFERS")
    matches = [entry for entry in inventory if type(entry) is dict and entry.get("path") == PUBLIC_COVERAGE_PATH]
    require(len(matches) == 1, "ACCEPTED_COVERAGE_ENTRY_MISSING_OR_DUPLICATED")
    return _coverage_entry(matches[0])


def get_json(url, *, expected=None):
    limit = DEFAULT_PUBLIC_BYTES
    if expected is not None:
        require(url == PUBLIC_COVERAGE_URL, "COVERAGE_BOUND_FOR_OTHER_RECEIPT_FORBIDDEN")
        limit = _coverage_entry(expected)["bytes"]
    request = urllib.request.Request(url, headers={"Cache-Control": "no-cache"})
    with urllib.request.urlopen(request, timeout=25) as response:
        if response.status != 200 or response.url != url:
            raise ValueError("Production health receipt failed or redirected")
        body = response.read(limit + 1)
        if len(body) > limit:
            raise ValueError("Production health receipt exceeds byte budget")
        if expected is not None and (len(body) != expected["bytes"] or digest(body) != expected["sha256"]):
            raise ValueError("Production coverage differs from accepted artifact bytes")
        return json.loads(body)


# A release in flight moves the accepted head a few minutes before the live
# bytes change (Dec 18: probe at 22:26:28, release 58 live at 22:28:56). Look
# again after a pause before calling it a failure; a lasting difference still fails.
COLLECTION_IN_FLIGHT_SECONDS = 165 * 60  # the collector job limit (D-169) plus queueing
PROMOTION_SETTLE_WAITS = (90, 90)  # the job limit is 5 min
IN_FLIGHT = "Production coverage differs from accepted artifact bytes"


def inspect_settled(contract, read_archive, now, authority, sleep=None):
    import time
    sleep = sleep or time.sleep
    for wait in PROMOTION_SETTLE_WAITS + (None,):
        try:
            return inspect(contract, read_archive, get_json, now, authority)
        except ValueError as error:
            if str(error) != IN_FLIGHT or wait is None:
                raise
            print(f"::notice title=probe::live coverage not yet the accepted release; looking again in {wait} s", file=sys.stderr)
            sleep(wait)


def inspect_collection(contract, read_archive, now, authority):
    """Check the installed Actions clock separately from source completeness.

    A dispatch can prove execution, but cannot prove the daily timer fired.
    The archive's trigger is compared with GitHub's own run metadata.
    """
    problems = []
    runs = authority._api("actions/workflows/subscription-collector.yml/runs?branch=main&per_page=20")["workflow_runs"]
    # A timer collection still inside its job limit is not a failure (Dec 18 and
    # 19: the 05:4x watchdog ran during the 05:17 collection and alerted). Judge
    # the previous timer run and leave the collector head, which is mid-run, alone.
    in_flight = next((run for run in runs if run.get("head_branch") == "main" and timer.trusted_run(run)
                      and run.get("status") in ("queued", "in_progress")
                      and 0 <= (instant(now) - instant(run["created_at"])).total_seconds() <= COLLECTION_IN_FLIGHT_SECONDS), None)
    if in_flight:
        runs = [run for run in runs if run is not in_flight]
    collector = read_archive("heads/cloud-collector.json")
    result = collector.get("result", {})
    run_id = result.get("githubRunId")
    if in_flight:
        pass
    elif not str(run_id).isdigit():
        problems.append("COLLECTOR_RUN_ID_MISSING")
    else:
        run = authority._api(f"actions/runs/{run_id}")
        if (run.get("path") != ".github/workflows/subscription-collector.yml"
                or run.get("head_sha") != collector.get("appRevision")
                or run.get("event") != result.get("githubEventName")):
            problems.append("COLLECTOR_GITHUB_IDENTITY_DIFFERS")
        if collector.get("phase") != "finish" or run.get("status") != "completed":
            problems.append("COLLECTOR_DID_NOT_FINISH")
    scheduled = latest_timer_collection(authority, runs)
    if not scheduled:
        problems.append("NO_ACTUAL_SCHEDULED_COLLECTION")
    else:
        age = (instant(now) - instant(scheduled["created_at"])).total_seconds()/3600
        if not 0 <= age <= contract["schedule"]["overdueHours"]:
            problems.append("SCHEDULED_COLLECTION_OVERDUE")
        if scheduled.get("status") != "completed" or scheduled.get("conclusion") != "success":
            problems.append("SCHEDULED_COLLECTION_FAILED_OR_UNFINISHED")
        try:
            acknowledgement = read_archive(f"ci/collection-runs/{scheduled['id']}-{scheduled.get('run_attempt', 1)}.json")
            if (not acknowledgement or acknowledgement.get("executionCompleted") is not True
                    or str(acknowledgement.get("githubRunId")) != str(scheduled["id"])
                    or acknowledgement.get("githubEventName") != scheduled.get("event")
                    or not timer.trusted_clock(acknowledgement)
                    or acknowledgement.get("githubRef") != "refs/heads/main"
                    or acknowledgement.get("appRevision") != scheduled.get("head_sha")
                    or acknowledgement.get("contractSha256") != digest(contract)):
                problems.append("SCHEDULED_COLLECTION_RECEIPT_DIFFERS")
        except (KeyError, ValueError, OSError, subprocess.SubprocessError):
            problems.append("SCHEDULED_COLLECTION_RECEIPT_MISSING")
    latest = read_archive("heads/latest-run.json")
    coverage = read_archive(latest["receipt"]["key"], reference=latest["receipt"])
    state = health(coverage, now, contract["schedule"]["overdueHours"], digest(contract))
    if not state["healthy"]:
        problems.append(state["reason"])
    separate_problems, details = separate_health(contract, coverage, read_archive=read_archive)
    problems.extend(separate_problems)
    return {"healthy": not problems, "checkedAt": now, "runId": coverage["runId"],
            "reasons": problems, "publicationEnabled": contract["publication"]["enabled"],
            "scheduledRunUrl": scheduled.get("html_url") if scheduled else None,
            "successfulTasks": coverage["successfulTasks"], "requiredTasks": coverage["requiredTasks"], **details}


def latest_timer_collection(authority, runs):
    """Newest trusted daily-timer run on main, ignoring backups that skipped
    because the day had already run (they succeed without collecting)."""
    for run in runs:
        if run.get("head_branch") != "main" or not timer.trusted_run(run):
            continue
        if run.get("status") == "completed" and run.get("conclusion") == "success":
            jobs = authority._api(f"actions/runs/{run['id']}/jobs?per_page=20").get("jobs", [])
            if any(j.get("name") == "collect-and-reconcile" and j.get("conclusion") == "skipped" for j in jobs):
                continue
        return run
    return None


def inspect_corrections(context, read_archive, run_id):
    """Report correction work separately from the fixed source denominator."""
    try:
        head = read_archive("heads/correction-collection.json")
        if head.get("runId") != run_id:
            return ["CORRECTION_COLLECTION_COVERS_DIFFERENT_RUN"]
        outcome = read_archive(head["outcome"]["key"], reference=head["outcome"])
        if outcome.get("runId") != run_id or outcome.get("policySha256") != context["policySha256"]:
            return ["CORRECTION_COLLECTION_POLICY_OR_RUN_DIFFERS"]
        pending = outcome.get("pending", [])
        if pending or outcome.get("error"):
            return ["FACTUAL_CORRECTIONS_PENDING_" + str(len(pending))] if pending else ["FACTUAL_CORRECTION_INPUT_ERROR"]
        expected = [group["id"] for group in context["requests"]["groups"]]
        actual = [group["groupId"] for group in outcome.get("admitted", [])]
        if len(actual) != len(expected) or set(actual) != set(expected):
            return ["FACTUAL_CORRECTION_ADMISSIONS_INCOMPLETE"]
        return []
    except (ValueError, OSError, KeyError, TypeError, subprocess.SubprocessError):
        return ["FACTUAL_CORRECTION_COLLECTION_MISSING_OR_INVALID"]


HEARTBEAT_SESSION = re.compile(r"github-(?:publisher-)?([0-9]+)-[0-9]+")


def heartbeat_run_active(heartbeat, authority, now):
    """A heartbeat written mid-run carries phase 2 until its run finishes.

    Dec 23: the 06:33 watchdog read the 05:17 collection's mid-run heartbeat
    (budget_reserved: 2) and reported WORKER_PHASE_FAILED. A phase is only a
    failure once the GitHub run that wrote it has stopped, or outlived its limit.
    """
    match = HEARTBEAT_SESSION.fullmatch(str(heartbeat.get("sessionId", "")))
    if not match or authority is None:
        return False
    try:
        run = authority._api(f"actions/runs/{match.group(1)}")
    except (ValueError, OSError, KeyError, TypeError, subprocess.SubprocessError):
        return False
    return (run.get("status") in ("queued", "in_progress")
            and 0 <= (instant(now) - instant(run["created_at"])).total_seconds() <= COLLECTION_IN_FLIGHT_SECONDS)


def inspect(contract, read_archive, get_live, now, authority=None):
    latest = read_archive("heads/latest-run.json")
    coverage = read_archive(latest["receipt"]["key"], reference=latest["receipt"])
    problems = []
    status = health(coverage, now, contract["schedule"]["overdueHours"], digest(contract))
    if not status["healthy"]:
        problems.append(status["reason"])
    separate_problems, details = separate_health(contract, coverage, read_archive=read_archive)
    problems.extend(separate_problems)
    expected = plan_run(contract, coverage["checkedAt"])
    if coverage["supplierCount"] != len(contract["suppliers"]) or coverage["requiredTasks"] != sum(t["required"] for t in expected["tasks"]):
        problems.append("COVERAGE_DENOMINATOR_DIFFERS")
    heartbeat = read_archive("heads/worker-heartbeat.json")
    age = (instant(now) - instant(heartbeat["finishedAt"])).total_seconds()/3600
    if not 0 <= age <= contract["schedule"]["overdueHours"]:
        problems.append("WORKER_HEARTBEAT_OVERDUE")
    if ((any(value != 0 for value in heartbeat.get("phases", {}).values()) or not heartbeat.get("phases"))
            and not heartbeat_run_active(heartbeat, authority, now)):
        problems.append("WORKER_PHASE_FAILED")
    native = heartbeat.get("executionMode") == "codex_cloud_native"
    if native:
        roles = {}
        for role in ("collector", "governance"):
            receipt = read_archive("heads/cloud-" + role + ".json")
            roles[role] = receipt
            checked_age = (instant(now) - instant(receipt["checkedAt"])).total_seconds()/3600
            if not 0 <= checked_age <= contract["schedule"]["overdueHours"] or receipt["phase"] != "finish":
                problems.append("CLOUD_" + role.upper() + "_NOT_FINISHED_OR_OVERDUE")
            if receipt.get("contractSha256") != digest(contract) or receipt["coverage"]["runId"] != coverage["runId"]:
                problems.append("CLOUD_" + role.upper() + "_COVERS_DIFFERENT_RUN_OR_POLICY")
        if roles["collector"]["sessionId"] == roles["governance"]["sessionId"]:
            problems.append("CLOUD_GOVERNANCE_CONTEXT_NOT_SEPARATE")
    production = read_archive("heads/production.json")
    if production.get("legacyBaseline"):
        problems.append("INITIAL_PRODUCTION_CUTOVER_PENDING")
        app = get_live("https://securitymarketpulse.com/app-release.json")
        if app != production.get("legacyAppReceipt"):
            problems.append("LEGACY_PRODUCTION_BASELINE_DIFFERS")
        return {"healthy": False, "checkedAt": now, "runId": coverage["runId"], "reasons": problems}
    saved = read_archive(f"releases/{production['releaseId']}.json")
    manifest = saved["manifest"]
    expected_coverage = None
    if authority:
        release_contract = contract
        if manifest.get("runId") != coverage["runId"] and manifest.get("contractSha256") != digest(contract):
            # The live release predates the newest collection and its contract
            # change; check it under its own contract until the publisher catches up.
            release_contract = read_archive(f"contracts/{manifest.get('contractSha256')}.json")
        _accepted_release(production, manifest, release_contract)
        test = read_archive(f"gate-receipts/{manifest['testProvenance']['githubRunId']}.json")
        require(type(test) is dict and digest(test) == manifest["testReceiptSha256"], "RELEASE_TEST_RECEIPT_DIFFERS")
        require(authority.verify_test_receipt(test, manifest["artifact"]) is True, "ACCEPTED_GATE_AUTHORITY_REQUIRED")
        expected_coverage = _accepted_coverage_inventory(manifest, test, read_archive)
    live = get_live("https://securitymarketpulse.com/deployment-receipt.json")
    try:
        verify_acknowledgement(manifest, live)
    except ValueError:
        problems.append("PRODUCTION_RELEASE_NOT_ACKNOWLEDGED")
    app = get_live("https://securitymarketpulse.com/app-release.json")
    if app.get("appRevision") != manifest["appRevision"] or app.get("dailySnapshotSha256") != manifest["snapshot"]["sha256"]:
        problems.append("DEPLOYED_APPLICATION_DATA_PAIR_DIFFERS")
    public = (get_live(PUBLIC_COVERAGE_URL, expected=expected_coverage) if expected_coverage is not None
              else get_live(PUBLIC_COVERAGE_URL))
    if authority:
        require(public.get("runId") == manifest.get("runId"), "ACCEPTED_PUBLIC_COVERAGE_RUN_DIFFERS")
    public_problems, _ = separate_health(contract, public, public=True, read_archive=read_archive)
    problems.extend('PUBLIC_' + reason for reason in public_problems)
    if public.get("runId") != coverage["runId"] or public.get("contractSha256") != digest(contract):
        problems.append("COLLECTION_HAS_NOT_REACHED_PRODUCTION")
    if public.get("complete") is not True or not public.get("validUntil") or instant(now) > instant(public["validUntil"]):
        problems.append("PUBLIC_COVERAGE_INCOMPLETE_OR_OVERDUE")
    if manifest.get("factualCorrections"):
        expected = manifest["factualCorrections"]
        public_corrections = get_live("https://securitymarketpulse.com/factual-corrections.json")
        if (public_corrections.get("enabled") is not True or public_corrections.get("policySha256") != expected["policySha256"]
                or [g["id"] for g in public_corrections.get("groups", [])] != expected["groupIds"]
                or [t["targetId"] for g in public_corrections.get("groups", []) for t in g["targets"]] != expected["targetIds"]
                or app.get("factualCorrections", {}).get("fileSha256") != expected["fileSha256"]):
            problems.append("PUBLIC_FACTUAL_CORRECTION_INVENTORY_DIFFERS")
    queue = read_archive("heads/cloud-snapshot.json" if native else "heads/dailySnapshot.json").get("reviewQueue", [])
    if queue:
        problems.append(f"HELD_CLAIMS_{len(queue)}")
    return {"healthy": not problems, "checkedAt": now, "runId": coverage["runId"], "reasons": problems, **details}


def triage(result, contract, coverage, previous, known, now):
    """Split known gaps from regressions (D-143).

    Alert when the collection is overdue, when a source fails that is not in
    the known-gap baseline, or when review stops moving between daily runs.
    Every other reason is kept as tracked, never dropped.
    """
    reasons = result.get("reasons", [])
    alerts = [r for r in reasons if not TRACKED_REASON.fullmatch(r)]
    tracked = [r for r in reasons if TRACKED_REASON.fullmatch(r)]
    try:
        age = (instant(now) - instant(coverage["checkedAt"])).total_seconds()/3600
        if not 0 <= age <= contract["schedule"]["overdueHours"]:
            alerts.append("COVERAGE_OVERDUE")
        if "COLLECTION_HAS_NOT_REACHED_PRODUCTION" in alerts and 0 <= age <= PUBLISH_GRACE_HOURS:
            alerts.remove("COLLECTION_HAS_NOT_REACHED_PRODUCTION")
            tracked.append("PUBLISH_PENDING")
        accepted = known["sourceGaps"]
        require(type(accepted) is dict, "KNOWN_GAPS_INVALID")
        def failing_sources(receipt):
            gaps = set(receipt["gapTaskIds"])
            return {row["sourceId"] for row in receipt["tasks"] if row["taskId"] in gaps and row.get("sourceId")}
        failing = failing_sources(coverage)
        # A source must fail on two daily runs in a row: one-day blips (rate
        # limits, a slow site) recover by themselves and would only add noise.
        repeated = failing & failing_sources(previous) if previous is not None else failing
        new = sorted(repeated - set(accepted))
        result["newSourceGapsFirstDay"] = sorted(failing - repeated - set(accepted))
        if new:
            alerts.append("NEW_SOURCE_GAPS_" + str(len(new)))
        result["newSourceGaps"] = new
        result["knownGapsNowCollecting"] = sorted(set(accepted) - failing)
        now_p = coverage["processing"]
        if previous is None:
            if now_p["pendingDocuments"]:
                alerts.append("REVIEW_TREND_UNREADABLE")
        else:
            before = previous["processing"]
            newly = newly_reviewed(coverage, previous)
            if newly is not None:
                # Totals move when a source's page list comes back partial one day and
                # whole the next, or when pages age out of the window (Dec 7: 372 "new"
                # pages were three such sources). Count pages each source newly reviewed.
                result["newlyReviewedDocuments"] = newly
                if now_p["pendingDocuments"] and newly == 0:
                    alerts.append("REVIEW_STALLED")
            elif (now_p["pendingDocuments"] and now_p["reviewedDocuments"] <= before["reviewedDocuments"]
                    and now_p["pendingDocuments"] >= before["pendingDocuments"]):
                alerts.append("REVIEW_STALLED")
            result["reviewedSincePreviousRun"] = now_p["reviewedDocuments"] - before["reviewedDocuments"]
    except (ValueError, KeyError, TypeError):
        alerts.append("TRIAGE_INPUT_INVALID")
    result["reasons"] = list(dict.fromkeys(alerts))
    result["tracked"] = list(dict.fromkeys(tracked))
    result["healthy"] = not result["reasons"]
    return result


def previous_day_coverage(commit, current_run, read_archive_at):
    """Newest archived coverage from an earlier daily run, or None."""
    history = api(f"commits?sha={commit}&path=state/heads/latest-run.json&per_page=10")
    for entry in history:
        head = read_archive_at(entry["sha"], "heads/latest-run.json")
        if head.get("runId") != current_run:
            return read_archive_at(entry["sha"], head["receipt"]["key"], reference=head["receipt"])
    return None


def notify(result):
    """Report through a workflow annotation, which the hourly health check reads.

    Issues live in the private repository the workflow token cannot write, so
    the outside health check (ops/timer) carries this alert to the owner.
    """
    reasons = ", ".join(result["reasons"]) or "none"
    tracked = ", ".join(result.get("tracked", [])) or "none"
    level = "notice" if result["healthy"] else "error"
    message = ("healthy" if result["healthy"] else "needs attention") + "; reasons: " + reasons + "; tracked known gaps (D-143, not alerting): " + tracked
    print(f"::{level} title={WATCHDOG_ANNOTATION}::" + message.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A"), file=sys.stderr)
    return {"delivery": "workflow_annotation", "title": WATCHDOG_ANNOTATION, "state": "closed" if result["healthy"] else "open"}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--notify", action="store_true")
    args = parser.parse_args()
    contract = json.loads((ROOT / "contracts/market.json").read_text())
    now = utcnow()
    result = None
    try:
        commit = api("git/ref/archive/market-evidence")["object"]["sha"]
        def read_archive_at(ref, key, reference=None):
            if not key.replace("/", "").replace("-", "").replace("_", "").replace(".", "").isalnum() or ".." in key.split("/"):
                raise ValueError("Invalid independent archive key")
            body = api(f"contents/state/{key}?ref={ref}", raw=True)
            if reference and (digest(body) != reference["sha256"] or len(body) != reference["bytes"]):
                raise ValueError("Independent coverage object hash differs")
            return json.loads(body)
        def read_archive(key, reference=None):
            return read_archive_at(commit, key, reference)
        authority = GitHubAuthority()
        try:
            contract, pending = collected_contract(contract, read_archive, contract_changed_at(authority), now,
                                                   contract["schedule"]["overdueHours"])
        except (ValueError, OSError, KeyError, TypeError, subprocess.SubprocessError):
            # Unreadable archive head: judge under main's contract, as before, so
            # the checks below still name what is wrong.
            pending = None
        result = inspect_collection(contract, read_archive, now, authority)
        if (ROOT / "contracts/factual-corrections.json").exists():
            from corrections import load_policy
            context = load_policy(ROOT, contract)
            result["reasons"] += inspect_corrections(context, read_archive, result["runId"])
            result["healthy"] = not result["reasons"]
        if contract["publication"]["enabled"]:
            publication = inspect_settled(contract, read_archive, now, authority)
            result["reasons"] = list(dict.fromkeys(result["reasons"] + publication["reasons"]))
        if pending:
            result["reasons"].append(pending)
        result["healthy"] = not result["reasons"]
    except (ValueError, OSError, KeyError, subprocess.SubprocessError) as error:
        # Name the failing check in the job log so the repair step can act on it
        # (the probe was red for days on a bare "ContractError"). Messages are the
        # pipeline's own reason codes, never archive content.
        print("::warning title=probe-error::" + type(error).__name__ + ": " + str(error)[:200].replace("\n", " "), file=sys.stderr)
        result = {**(result or {}), "healthy": False, "checkedAt": now,
                  "reasons": list(dict.fromkeys((result or {}).get("reasons", []) + ["INDEPENDENT_PROBE_FAILED", type(error).__name__]))}
    else:
        try:
            latest = read_archive("heads/latest-run.json")
            coverage = read_archive(latest["receipt"]["key"], reference=latest["receipt"])
            try:
                previous = previous_day_coverage(commit, coverage["runId"], read_archive_at)
            except (ValueError, OSError, KeyError, TypeError, subprocess.SubprocessError):
                previous = None
            known = json.loads(KNOWN_GAPS_PATH.read_text())
            result = triage(result, contract, coverage, previous, known, now)
        except (ValueError, OSError, KeyError, TypeError, subprocess.SubprocessError) as error:
            result = {**result, "healthy": False,
                      "reasons": list(dict.fromkeys(result.get("reasons", []) + ["TRIAGE_FAILED", type(error).__name__]))}
    if args.notify:
        result["notification"] = notify(result)
    print(json.dumps(result, indent=2))
    return 0 if result["healthy"] else 2


if __name__ == "__main__":
    raise SystemExit(main())
