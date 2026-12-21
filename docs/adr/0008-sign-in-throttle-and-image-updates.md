# 0008 Throttle sign-ins in memory, update image packages at build time

**Status:** accepted, 2026-12-21

## Decision
- Failed sign-ins are counted in the API process, per account and address and per address alone (`LoginThrottle`).
  A blocked attempt is refused before the password is checked, with status 429 and `Retry-After`.
- Accounts are not locked. A lock would let anyone shut out a known user name; the address in the key prevents that.
- nginx overwrites `X-Forwarded-For`, so the API can trust the address that nginx reports.
- All three images install Alpine's security updates during the build (`apk upgrade`). The dependency scan checks the
  result with the public OSV database, and the advisories that remain are judged against the actual configuration.

## Consequences
- One API instance only. A second instance would need a shared store such as the database.
- A restart clears the counts. This is acceptable for a local demonstrator and documented in `docs/SECURITY.md`.
- Two builds on different days can contain different Alpine package versions. The scan shows what was built.
