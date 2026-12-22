#!/usr/bin/env python3
"""Turns real test and coverage reports into one normalised evidence file (schema aerotrace-evidence/1).

It only reads local files and never runs anything. A missing report means NOT_RUN, never passed. Reports whose declared
counts do not match their content are refused. Uses the Python standard library only.
"""
import argparse
import hashlib
import json
import pathlib
import re
import sys
import xml.etree.ElementTree as ET
from datetime import datetime, timezone

SCHEMA = "aerotrace-evidence/1"
MAX_REPORT_BYTES = 10 * 1024 * 1024
MAX_MESSAGE = 2000
STAGES = ["BUILD", "UNIT_TESTS", "INTEGRATION_TESTS", "FRONTEND_TESTS", "QUALITY_GATE", "CONTAINER_BUILD", "E2E_TESTS", "RELEASE"]
TEST_STAGES = {"UNIT_TESTS": "BACKEND_UNIT", "INTEGRATION_TESTS": "BACKEND_INTEGRATION", "FRONTEND_TESTS": "FRONTEND", "E2E_TESTS": "E2E"}
STATUS_WORDS = {"success": "PASSED", "passed": "PASSED", "0": "PASSED", "failure": "FAILED", "failed": "FAILED",
                "skipped": "SKIPPED", "cancelled": "SKIPPED", "not_run": "NOT_RUN", "": "NOT_RUN"}


class EvidenceError(Exception):
    """The report cannot be trusted, with a message that says why."""


def parse_xml(path):
    """Parses XML without DTD processing. The standard parser never loads external files; entity definitions are refused."""
    if path.stat().st_size > MAX_REPORT_BYTES:
        raise EvidenceError(f"{path.name}: larger than {MAX_REPORT_BYTES} bytes")
    raw = path.read_bytes()
    if b"<!ENTITY" in raw:
        raise EvidenceError(f"{path.name}: entity definitions are not allowed")
    try:
        return ET.fromstring(raw), hashlib.sha256(raw).hexdigest()
    except ET.ParseError as error:
        raise EvidenceError(f"{path.name}: not well-formed XML ({error})") from error


def clean_message(text, root):
    """Removes colour codes, local paths and anything that looks like a credential, and limits the length."""
    text = re.sub(r"\x1b\[[0-9;]*m", "", text or "")
    text = text.replace(str(root) + "/", "")
    text = re.sub(r"/(?:home|Users|root|runner)/[^\s:)'\"]*/", "…/", text)
    text = re.sub(r"(?i)\b(password|token|secret|authorization|cookie)\b(\s*[=:]\s*)\S+", r"\1\2[removed]", text)
    text = "".join(c for c in text if c in "\n\t" or ord(c) >= 32).strip()
    return text if len(text) <= MAX_MESSAGE else text[: MAX_MESSAGE - 1] + "…"


def test_key(category, case):
    """A stable identifier that requirements can refer to. Repetitions of a parameterised test share one key."""
    name, owner = case.get("name", ""), case.get("classname", "")
    if category.startswith("BACKEND"):
        return f"backend:{owner}#{re.split(r'[({[]', name)[0].strip()}"
    prefix = "frontend" if category == "FRONTEND" else "e2e"
    return f"{prefix}:{owner}#{name}"


def milliseconds(seconds):
    try:
        return max(0, round(float((seconds or "0").replace(",", "")) * 1000))
    except ValueError:
        return 0


def case_result(case):
    for tag, status in (("failure", "FAILED"), ("error", "ERROR"), ("skipped", "SKIPPED")):
        node = case.find(tag)
        if node is not None:
            return status, (node.get("message") or "") + ("\n" + node.text if node.text else "")
    return "PASSED", None


def read_junit(path, category, root):
    """Reads one JUnit XML file. Only <testsuite> elements with direct <testcase> children count, so nested totals are not added twice."""
    tree, digest = parse_xml(path)
    if tree.tag not in ("testsuite", "testsuites"):
        raise EvidenceError(f"{path.name}: expected a JUnit report, found <{tree.tag}>")
    suites = []
    for suite in tree.iter("testsuite"):
        cases = suite.findall("testcase")
        if not cases:
            if int(suite.get("tests") or 0) and not suite.findall("testsuite"):
                raise EvidenceError(f"{path.name}: suite declares tests but contains none")
            continue
        tests = []
        for case in cases:
            status, message = case_result(case)
            tests.append({"key": test_key(category, case)[:400], "name": (case.get("name") or "unnamed")[:400], "status": status,
                          "durationMs": milliseconds(case.get("time")), "message": clean_message(message, root) if message else None})
        declared = {"tests": len(tests), "failures": sum(t["status"] == "FAILED" for t in tests), "errors": sum(t["status"] == "ERROR" for t in tests),
                    "skipped": sum(t["status"] == "SKIPPED" for t in tests)}
        for field, counted in declared.items():
            if suite.get(field) is not None and int(suite.get(field)) != counted:
                raise EvidenceError(f"{path.name}: declares {field}={suite.get(field)} but contains {counted}")
        suites.append({"category": category, "name": (suite.get("name") or path.stem)[:300], "durationMs": milliseconds(suite.get("time")),
                       "reportName": path.name[:200], "reportSha256": digest, "tests": tests})
    return suites


def read_coverage(path):
    """Takes the report totals only: direct <counter> children of <report>."""
    tree, _ = parse_xml(path)
    if tree.tag != "report":
        raise EvidenceError(f"{path.name}: expected a JaCoCo report, found <{tree.tag}>")
    values = []
    for counter in tree.findall("counter"):
        if counter.get("type") in ("LINE", "BRANCH"):
            covered = int(counter.get("covered"))
            values.append({"scope": "BACKEND", "metric": counter.get("type"), "covered": covered, "total": covered + int(counter.get("missed"))})
    return values


def read_gate(path):
    """The minimums of the JaCoCo check with the id 'gate' in a Maven POM, as this commit defines them: {'LINE': 0.8, ...}.

    Only BUNDLE rules with COVEREDRATIO limits count, because those are what the evidence's report totals are compared with.
    """
    tree, _ = parse_xml(path)
    ns = {"m": "http://maven.apache.org/POM/4.0.0"}
    minimums = {}
    for execution in tree.iterfind(".//m:execution", ns):
        if (execution.findtext("m:id", namespaces=ns) or "").strip() != "gate":
            continue
        for rule in execution.iterfind(".//m:rule", ns):
            if (rule.findtext("m:element", namespaces=ns) or "BUNDLE").strip() != "BUNDLE":
                continue
            for limit in rule.iterfind(".//m:limit", ns):
                counter = (limit.findtext("m:counter", namespaces=ns) or "").strip()
                value = (limit.findtext("m:value", namespaces=ns) or "").strip()
                minimum = (limit.findtext("m:minimum", namespaces=ns) or "").strip()
                if counter in ("LINE", "BRANCH") and value == "COVEREDRATIO" and minimum:
                    ratio = float(minimum)
                    if not 0 <= ratio <= 1:
                        raise EvidenceError(f"{path.name}: gate minimum {minimum} for {counter} is not a ratio")
                    minimums[counter] = ratio
    if not minimums:
        raise EvidenceError(f"{path.name}: no JaCoCo check with the id 'gate' and a line or branch minimum")
    return minimums


def report_files(location):
    if not location:
        return []
    path = pathlib.Path(location)
    if path.is_dir():
        return sorted(path.glob("TEST-*.xml"))
    return [path] if path.is_file() else []


def stage_list(explicit, suites):
    """Test stages follow from their reports. All other stages need an explicit command result, otherwise they are NOT_RUN."""
    stages = []
    for stage in STAGES:
        word, _, duration = explicit.get(stage, "").partition(":")
        if word.lower() not in STATUS_WORDS:
            raise EvidenceError(f"{stage}: unknown status '{word}'")
        status = STATUS_WORDS[word.lower()]
        detail = None
        if stage in TEST_STAGES:
            own = [t for s in suites if s["category"] == TEST_STAGES[stage] for t in s["tests"]]
            if own:
                bad = sum(t["status"] in ("FAILED", "ERROR") for t in own)
                if bad:
                    status, detail = "FAILED", f"{bad} of {len(own)} tests failed"
                elif status == "FAILED":
                    detail = "The command failed although every reported test passed"
                else:
                    status, detail = "PASSED", f"{len(own)} tests"
            elif status == "PASSED":
                status, detail = "NOT_RUN", "No report was found"
        stages.append({"stage": stage, "status": status, "durationMs": int(duration) if duration else None, "detail": detail})
    return stages


def collect(args):
    root = pathlib.Path(args.root).resolve()
    suites = []
    for category, location in (("BACKEND_UNIT", args.backend_unit), ("BACKEND_INTEGRATION", args.backend_integration),
                               ("FRONTEND", args.frontend), ("E2E", args.e2e)):
        for report in report_files(location):
            suites += read_junit(report, category, root)
    coverage = read_coverage(pathlib.Path(args.jacoco)) if args.jacoco and pathlib.Path(args.jacoco).is_file() else []
    if args.gate and coverage:
        gate = read_gate(pathlib.Path(args.gate))
        for c in coverage:
            if c["metric"] in gate:
                c["minimum"] = gate[c["metric"]]
    if not re.fullmatch(r"[0-9a-f]{40}", args.commit):
        raise EvidenceError("commit: a full 40-character SHA is required")
    explicit = dict(item.split("=", 1) for item in args.stage)
    unknown = set(explicit) - set(STAGES)
    if unknown:
        raise EvidenceError(f"unknown stage: {', '.join(sorted(unknown))}")
    return {"schema": SCHEMA, "source": args.source, "environment": args.environment[:200], "commitSha": args.commit, "branch": args.branch[:200],
            "workingTreeClean": args.clean == "true", "executedAt": args.executed_at or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "ciRunId": args.ci_run_id or None, "ciRunUrl": args.ci_run_url or None,
            "stages": stage_list(explicit, suites), "suites": suites, "coverage": coverage}


def parser():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--root", default=".")
    p.add_argument("--source", choices=["LOCAL", "GITHUB_ACTIONS"], default="LOCAL")
    p.add_argument("--environment", default="unknown")
    p.add_argument("--commit", required=True)
    p.add_argument("--branch", default="unknown")
    p.add_argument("--clean", choices=["true", "false"], default="false", help="whether the working tree matched the commit")
    p.add_argument("--executed-at")
    p.add_argument("--ci-run-id")
    p.add_argument("--ci-run-url")
    p.add_argument("--backend-unit")
    p.add_argument("--backend-integration")
    p.add_argument("--jacoco")
    p.add_argument("--gate", help="Maven POM whose JaCoCo check 'gate' sets the coverage minimums")
    p.add_argument("--frontend")
    p.add_argument("--e2e")
    p.add_argument("--stage", action="append", default=[], metavar="NAME=STATUS[:MILLISECONDS]")
    p.add_argument("--out", required=True)
    return p


def main(argv=None):
    args = parser().parse_args(argv)
    try:
        evidence = collect(args)
    except EvidenceError as error:
        print(f"Evidence refused: {error}", file=sys.stderr)
        return 2
    out = pathlib.Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(evidence, ensure_ascii=False, indent=1))
    tests = [t for s in evidence["suites"] for t in s["tests"]]
    print(f"{out}: {len(tests)} tests in {len(evidence['suites'])} suites, {sum(t['status'] in ('FAILED', 'ERROR') for t in tests)} failed")
    for stage in evidence["stages"]:
        print(f"  {stage['stage']:<18} {stage['status']:<8} {stage['detail'] or ''}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
