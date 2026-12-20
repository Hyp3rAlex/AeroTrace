package dev.aerotrace.quality;

import dev.aerotrace.identity.Role;

/** The complete finding lifecycle: who may move a finding from which status to which. */
public enum FindingCommand {
    START(Role.ENGINEER, FindingStatus.OPEN, FindingStatus.IN_PROGRESS),
    SUBMIT(Role.ENGINEER, FindingStatus.IN_PROGRESS, FindingStatus.AWAITING_VERIFICATION),
    APPROVE(Role.REVIEWER, FindingStatus.AWAITING_VERIFICATION, FindingStatus.RESOLVED),
    REJECT(Role.REVIEWER, FindingStatus.AWAITING_VERIFICATION, FindingStatus.IN_PROGRESS),
    REOPEN(Role.REVIEWER, FindingStatus.RESOLVED, FindingStatus.IN_PROGRESS);

    final Role role;
    final FindingStatus from;
    final FindingStatus to;

    FindingCommand(Role role, FindingStatus from, FindingStatus to) {
        this.role = role;
        this.from = from;
        this.to = to;
    }
}
