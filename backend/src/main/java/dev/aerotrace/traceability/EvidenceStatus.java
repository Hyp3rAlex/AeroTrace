package dev.aerotrace.traceability;

import java.util.Collection;

/** What the stored evidence says about a requirement. Always derived, never stored. */
public enum EvidenceStatus {
    /** At least one current result failed. */
    FAILED,
    /** A result exists, but something changed after it. */
    STALE,
    /** Evidence is planned, at least one result is missing. */
    NOT_RUN,
    /** Nobody has defined how this requirement is checked. */
    UNVERIFIED,
    PASSED,
    /** Documented as not applicable. */
    NOT_APPLICABLE;

    /** One planned check: an inspection of one component, or one linked test. */
    public enum Check { PASSED, FAILED, STALE, MISSING }

    public static EvidenceStatus of(boolean notApplicable, Collection<Check> checks) {
        if (notApplicable) {
            return NOT_APPLICABLE;
        }
        if (checks.isEmpty()) {
            return UNVERIFIED;
        }
        if (checks.contains(Check.FAILED)) {
            return FAILED;
        }
        if (checks.contains(Check.MISSING)) {
            return NOT_RUN;
        }
        return checks.contains(Check.STALE) ? STALE : PASSED;
    }
}
