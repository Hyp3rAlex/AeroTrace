#!/usr/bin/env python3
"""Checks every dependency against the public OSV database (https://osv.dev).

Sends only names and versions of public packages. Needs Docker images built by scripts/demo.sh or docker compose build.
Usage: scripts/scan_dependencies.py [output.json]   Exit code 1 when something was found, 2 when the scan is incomplete.
The images are those of the Compose project named by AEROTRACE_SCAN_PROJECT (default aerotrace), so a separate test
stack can be scanned without rebuilding the demo's images.
"""
import json
import os
import pathlib
import re
import subprocess
import sys
import tempfile
import urllib.request
from datetime import datetime, timezone

ROOT = pathlib.Path(__file__).resolve().parent.parent
API = "https://api.osv.dev/v1/"
PROJECT = os.environ.get("AEROTRACE_SCAN_PROJECT", "aerotrace")
IMAGES = [f"{PROJECT}-{service}" for service in ("api", "web", "db")]


def run(*command, cwd=ROOT):
    return subprocess.run(command, cwd=cwd, check=True, capture_output=True, text=True).stdout


def maven():
    with tempfile.TemporaryDirectory() as folder:
        out = pathlib.Path(folder, "list.txt")
        run("./mvnw", "-q", "-B", "dependency:list", f"-DoutputFile={out}", cwd=ROOT / "backend")
        for line in out.read_text().splitlines():
            parts = re.sub(r"\x1b\[[0-9;]*m", "", line).strip().split(" ")[0].split(":")
            if len(parts) >= 5:
                yield "Maven", f"{parts[0]}:{parts[1]}", parts[-2], "test" if parts[-1] == "test" else "shipped"


def npm():
    lock = json.loads((ROOT / "frontend/package-lock.json").read_text())
    for path, package in lock["packages"].items():
        if path and not package.get("link"):
            yield "npm", package.get("name") or path.split("node_modules/")[-1], package["version"], "build" if package.get("dev") else "shipped"


def image(name):
    read = lambda path: run("docker", "run", "--rm", "--network", "none", "--entrypoint", "cat", name, path)
    version = re.match(r"\d+\.\d+", read("/etc/alpine-release")).group()
    for block in read("/lib/apk/db/installed").split("\n\n"):
        fields = dict(line.split(":", 1) for line in block.splitlines() if line[:2] in ("P:", "V:", "o:"))
        if "P" in fields:
            yield f"Alpine:v{version}", fields.get("o", fields["P"]), fields["V"], name


def call(path, body=None):
    data = json.dumps(body).encode() if body is not None else None
    request = urllib.request.Request(API + path, data, {"Content-Type": "application/json", "User-Agent": "dependency-scan"})
    with urllib.request.urlopen(request, timeout=60) as response:
        return json.load(response)


def query(packages):
    """Returns the ids of the known vulnerabilities for each package, following further result pages."""
    found = {p: set() for p in packages}
    todo = [(p, None) for p in packages]
    while todo:
        part, todo = todo[:500], todo[500:]
        queries = [{"package": {"ecosystem": e, "name": n}, "version": v, **({"page_token": token} if token else {})} for (e, n, v), token in part]
        results = call("querybatch", {"queries": queries})["results"]
        if len(results) != len(part):
            raise RuntimeError("OSV returned an incomplete answer")
        for (package, _), result in zip(part, results):
            found[package].update(v["id"] for v in result.get("vulns", []))
            if result.get("next_page_token"):
                todo.append((package, result["next_page_token"]))
    return found


def main():
    used = {}
    for source in (maven(), npm(), *map(image, IMAGES)):
        for ecosystem, name, version, where in source:
            used.setdefault((ecosystem, name, version), set()).add(where)
    # A scan that cannot find a known old problem proves nothing, so it is tested first.
    control = ("Maven", "org.apache.logging.log4j:log4j-core", "2.14.1")
    if "GHSA-jfh8-c2jp-5v3q" not in query([control])[control]:
        raise RuntimeError("control query failed: OSV did not report Log4Shell for log4j-core 2.14.1")
    found = query(list(used))
    findings = []
    for (ecosystem, name, version), ids in sorted(found.items()):
        for identifier in sorted(ids):
            detail = call("vulns/" + identifier)
            fixed = sorted({e["fixed"] for a in detail.get("affected", []) if a.get("package", {}).get("name") == name and a["package"].get("ecosystem") == ecosystem
                            for r in a.get("ranges", []) if r.get("type") != "GIT" for e in r.get("events", []) if "fixed" in e})
            severity = detail.get("database_specific", {}).get("severity") or next((s["score"] for s in detail.get("severity", [])), "not rated")
            findings.append({"id": identifier, "aliases": detail.get("aliases", []) + detail.get("upstream", []), "ecosystem": ecosystem,
                             "package": name, "version": version, "used": sorted(used[ecosystem, name, version]), "severity": severity,
                             "fixedIn": fixed, "summary": detail.get("summary") or detail.get("details", "")[:200]})
    counts = {}
    for ecosystem, _, _ in used:
        counts[ecosystem] = counts.get(ecosystem, 0) + 1
    report = {"scannedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"), "commit": run("git", "rev-parse", "HEAD").strip(),
              "source": "osv.dev", "images": IMAGES, "packages": counts, "findings": findings}
    if len(sys.argv) > 1:
        pathlib.Path(sys.argv[1]).write_text(json.dumps(report, indent=2) + "\n")
    print("Packages checked: " + ", ".join(f"{k} {v}" for k, v in sorted(counts.items())))
    for f in findings:
        print(f"{f['id']} {f['severity']} {f['package']} {f['version']} ({', '.join(f['used'])}), fixed in {', '.join(f['fixedIn']) or 'no release'}: {f['summary']}")
    print(f"{len(findings)} known vulnerabilities")
    return 1 if findings else 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, RuntimeError, subprocess.CalledProcessError) as problem:
        print(f"Scan incomplete: {problem}", file=sys.stderr)
        sys.exit(2)
