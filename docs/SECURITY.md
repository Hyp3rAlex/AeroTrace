# Security notes

AeroTrace is a local demonstrator with synthetic data. It is not hardened for the internet. This page records what was
checked, how, and what is still open.

## Exposure
| Part | Reachable at | Notes |
|---|---|---|
| Web server (nginx) | `127.0.0.1:8088` | the only entry for the browser; plain HTTP |
| API (Spring Boot) | inside the Compose network only | reached through nginx under `/api` |
| PostgreSQL | `127.0.0.1:5433` | for local tools; password from `.env` |

Ports are bound to `127.0.0.1` in `compose.yaml`, so other computers cannot connect. The containers of API and web
server run as unprivileged users.

## Sign-in and session
- Session cookie: `HttpOnly`, `SameSite=Lax`, `Secure` when `AEROTRACE_SECURE_COOKIE=true` (needs HTTPS), 30 minutes.
- Every write needs a CSRF token (cookie `XSRF-TOKEN`, header `X-XSRF-TOKEN`). The session id changes at sign-in.
- Roles are checked by the server for each request (`SecurityConfig`); anything not listed there is refused.
- **Throttling** (`LoginThrottle`): five failed sign-ins for one account from one address, or twenty from one address,
  within 15 minutes block further attempts with status 429 and `Retry-After`. The block ends when the oldest of these
  failures is 15 minutes old. A successful sign-in clears the count for that account at that address.
- nginx replaces `X-Forwarded-For` with the address it sees, so a browser cannot choose its own address for the limit.
- Limits of the throttle: counts live in memory, so a restart resets them and several API instances would count
  separately. Behind the local Docker network every browser on this computer shares one address.
- Demo passwords come from `.env` and are meant for local use only.

## Dependency scan
`scripts/scan_dependencies.py` lists every Maven package (including test scope), every npm package in
`package-lock.json` (including build tools), and the Alpine packages inside the three images. It asks the public OSV
database ([osv.dev](https://osv.dev)) about these names and versions; nothing else leaves the computer. Before the real
query it checks that OSV reports Log4Shell for `log4j-core` 2.14.1, so an empty answer cannot hide a broken query.
It exits with 1 when something is found and with 2 when the scan could not finish.

Results on 2026-12-21, commit `6dededf` plus the changes of this step (reports in `evidence/`, not in Git):

| Run | Maven | npm | Alpine packages | Known vulnerabilities |
|---|---|---|---|---|
| Images as built before | 163 | 489 | 129 | 113, all in Alpine packages of the three images |
| Base images pulled again | 163 | 489 | 129 | 113: the published base images had not changed |
| `apk upgrade` in API and web image | 163 | 489 | 120 | 21 |
| `apk upgrade` in the database image as well | 163 | 489 | 120 | 16 |

No Maven or npm package had a known vulnerability. The fix was to install Alpine's security updates while building
each image (`RUN apk upgrade --no-cache` in `backend/Dockerfile`, `frontend/Dockerfile` and `db/Dockerfile`). Builds
therefore pick up the newest Alpine packages of the same Alpine release, which is a trade between reproducibility and
up-to-date fixes.

### Resolved on 24 Dec 2026: 16 advisories for nginx 1.30.6 in the web image
The former base image `nginxinc/nginx-unprivileged:stable-alpine` installs its own nginx build and pins its version,
so `apk upgrade` did not replace it, and on 24 Dec 2026 its newest image was still nginx 1.30.6 (built 19 Oct 2026).
Every one of the 16 advisories needed a feature that `frontend/nginx.conf` does not use (TLS, HTTP/2 or HTTP/3, the
mail or stream modules, client certificates or OCSP, subrequests, `alias` or `root` built from variables, `map` with
`try_files`, FastCGI, uWSGI or SCGI backends, the mp4 module), and the server is reachable only from this computer.
The official image `nginx:stable-alpine` had nginx 1.30.9 (built 9 Dec 2026), the newest fixed version that OSV names.
`frontend/Dockerfile` now starts from it and runs nginx without root as before (uid 101: no `user` directive, the pid
file in `/tmp`, the cache directory writable). Checked on commit `12af7b6`: the image reports nginx 1.30.9 and runs as
uid 101, every end-to-end test passed against it, and the scan of the test stack's images
(`AEROTRACE_SCAN_PROJECT=aerotrace-e2e`) found no known vulnerability among 163 Maven, 490 npm and 122 Alpine
packages. The demo on port 8088 still runs the older image until it is rebuilt from `main` after the merge.

## Other limits
- The audit trail is append-only through the application and a database trigger. A database owner can remove the
  trigger, so it prevents mistakes, not deliberate tampering.
- Imported test evidence is checked for form and consistency, not signed.
- No TLS. Put a reverse proxy with HTTPS in front and set `AEROTRACE_SECURE_COOKIE=true` before any use beyond this
  computer. This was not done or tested here.
