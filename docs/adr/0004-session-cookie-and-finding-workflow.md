# ADR 0004: Session cookie, CSRF token and one workflow policy

Status: accepted, 2026-12-20

**Sign-in.** Frontend and API share one origin, so a server session with an HttpOnly, SameSite=Lax cookie is the simplest
safe option. Spring Security's own login filter handles session fixation and CSRF token rotation. No token is stored in
JavaScript.

**Workflow.** `FindingCommand` lists every transition with its role. `FindingWorkflow` decides whether a command is allowed.
The same decision enforces the API call and tells the interface which steps are available and why a step is blocked, so
the two cannot drift apart.

Rules:
1. A finding needs a failed inspection.
2. Submission needs at least one corrective action, no open mandatory action, and a passing re-inspection of the same
   requirement that was recorded after the finding.
3. Only a reviewer who did not work on the finding can approve, reject or reopen it.
4. Inspections have no update or delete operation. Component status is derived and never stored.

**Audit trail.** Events are written in the same transaction as the change. A database trigger blocks update, delete and
truncate. This prevents accidental changes; it is not tamper-proof, because a database owner can remove the trigger.
