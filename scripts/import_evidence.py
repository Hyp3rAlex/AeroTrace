#!/usr/bin/env python3
"""Imports an evidence file into a local AeroTrace instance as administrator.

The password comes from AEROTRACE_DEMO_PASSWORD (environment or .env). Importing the same run twice changes nothing.
"""
import argparse
import http.cookiejar
import json
import os
import pathlib
import sys
import urllib.error
import urllib.parse
import urllib.request


def password():
    if os.environ.get("AEROTRACE_DEMO_PASSWORD"):
        return os.environ["AEROTRACE_DEMO_PASSWORD"]
    env = pathlib.Path(__file__).resolve().parent.parent / ".env"
    for line in env.read_text().splitlines() if env.is_file() else []:
        if line.startswith("AEROTRACE_DEMO_PASSWORD="):
            return line.split("=", 1)[1].strip()
    sys.exit("Set AEROTRACE_DEMO_PASSWORD or create .env")


class Client:
    def __init__(self, base):
        host = urllib.parse.urlparse(base).hostname
        if host not in ("localhost", "127.0.0.1"):
            sys.exit("Only a local instance is allowed.")
        self.base, self.jar = base.rstrip("/"), http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))

    def send(self, method, path, body=None, kind="application/json"):
        token = next((c.value for c in self.jar if c.name == "XSRF-TOKEN"), "")
        request = urllib.request.Request(self.base + path, data=body, method=method, headers={"X-XSRF-TOKEN": token, "Content-Type": kind})
        with self.opener.open(request, timeout=30) as response:
            return response.status, response.read()


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("file")
    p.add_argument("--url", default="http://localhost:8088")
    args = p.parse_args()
    client = Client(args.url)
    try:
        client.send("GET", "/api/auth/csrf")
        client.send("POST", "/api/auth/login", urllib.parse.urlencode({"username": "admin", "password": password()}).encode(), "application/x-www-form-urlencoded")
        client.send("GET", "/api/auth/me")
        status, body = client.send("POST", "/api/verification/runs", pathlib.Path(args.file).read_bytes())
    except urllib.error.HTTPError as error:
        sys.exit(f"Import refused ({error.code}): {error.read().decode(errors='replace')[:1500]}")
    except urllib.error.URLError as error:
        sys.exit(f"{args.url} cannot be reached: {error.reason}")
    run = json.loads(body)
    print(f"{run['ref']} {'imported' if status == 201 else 'was already imported'}, status {run['status']}")


if __name__ == "__main__":
    main()
