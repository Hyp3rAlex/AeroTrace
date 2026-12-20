package dev.aerotrace.quality;

import dev.aerotrace.common.ApiException;
import dev.aerotrace.identity.Role;
import java.util.Locale;

/**
 * Pure decision logic for finding transitions. The API uses it both to enforce a command and to tell the
 * user interface which commands are possible, so the two can never disagree.
 */
final class FindingWorkflow {

    /**
     * @param evidenceValid for a submission: a usable re-inspection exists; for an approval: the submitted one is still usable
     * @param actorInvolved the actor owns, raised or submitted the finding, or owns one of its actions
     */
    record Context(FindingStatus status, int actions, long openMandatoryActions, boolean evidenceValid,
                   boolean actorInvolved) {
    }

    enum Verdict { ALLOWED, FORBIDDEN, CONFLICT }

    record Decision(Verdict verdict, String reason) {

        static final Decision ALLOWED = new Decision(Verdict.ALLOWED, null);

        boolean allowed() {
            return verdict == Verdict.ALLOWED;
        }

        void orThrow() {
            switch (verdict) {
                case FORBIDDEN -> throw ApiException.forbidden(reason);
                case CONFLICT -> throw ApiException.conflict(reason);
                case ALLOWED -> { }
            }
        }
    }

    private FindingWorkflow() {
    }

    static Decision evaluate(FindingCommand command, Role role, Context ctx) {
        if (role != command.role) {
            return forbidden("This step is reserved for the " + label(command.role) + " role.");
        }
        if (ctx.status() != command.from) {
            return conflict("The finding is " + label(ctx.status()) + "; this step needs it to be " + label(command.from) + ".");
        }
        if (command == FindingCommand.SUBMIT) {
            if (ctx.actions() == 0) {
                return conflict("Add at least one corrective action first.");
            }
            if (ctx.openMandatoryActions() > 0) {
                long open = ctx.openMandatoryActions();
                return conflict(open == 1 ? "1 mandatory corrective action is still open."
                        : open + " mandatory corrective actions are still open.");
            }
            if (!ctx.evidenceValid()) {
                return conflict("Record a passing re-inspection of the same requirement first.");
            }
        }
        if (command.role == Role.REVIEWER && ctx.actorInvolved()) {
            return forbidden("You worked on this finding, so someone else must review it.");
        }
        if (command == FindingCommand.APPROVE && !ctx.evidenceValid()) {
            return conflict("A later inspection failed, so the submitted evidence is outdated. Reject it and ask for a new re-inspection.");
        }
        return Decision.ALLOWED;
    }

    private static Decision forbidden(String reason) {
        return new Decision(Verdict.FORBIDDEN, reason);
    }

    private static Decision conflict(String reason) {
        return new Decision(Verdict.CONFLICT, reason);
    }

    private static String label(Enum<?> value) {
        return value.name().toLowerCase(Locale.ROOT).replace('_', ' ');
    }
}
