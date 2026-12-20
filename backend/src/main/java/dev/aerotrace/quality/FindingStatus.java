package dev.aerotrace.quality;

public enum FindingStatus {
    OPEN, IN_PROGRESS, AWAITING_VERIFICATION, RESOLVED;

    /** Actions and details can only change while the work is still being carried out. */
    public boolean isEditable() {
        return this == OPEN || this == IN_PROGRESS;
    }
}
