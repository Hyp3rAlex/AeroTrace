package dev.aerotrace.quality;

import dev.aerotrace.common.BaseEntity;
import dev.aerotrace.identity.UserAccount;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.ManyToOne;
import java.time.Instant;
import java.time.LocalDate;

@Entity
public class CorrectiveAction extends BaseEntity {

    private String ref;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Finding finding;
    private String description;
    private boolean mandatory;
    @Enumerated(EnumType.STRING)
    private ActionStatus status;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private UserAccount owner;
    private LocalDate dueDate;
    private String completionNote;
    private Instant createdAt;
    private Instant completedAt;
    @ManyToOne(fetch = FetchType.LAZY)
    private TechnicalReview requestedByReview;

    protected CorrectiveAction() {
    }

    CorrectiveAction(String ref, Finding finding, String description, boolean mandatory, UserAccount owner,
                     LocalDate dueDate, Instant now) {
        this.ref = ref;
        this.finding = finding;
        this.description = description;
        this.mandatory = mandatory;
        this.owner = owner;
        this.dueDate = dueDate;
        this.status = ActionStatus.OPEN;
        this.createdAt = now;
    }

    void complete(String note, Instant now) {
        this.status = ActionStatus.DONE;
        this.completionNote = note;
        this.completedAt = now;
    }

    void requestedBy(TechnicalReview review) {
        this.requestedByReview = review;
    }

    boolean blocksSubmission() {
        return mandatory && status != ActionStatus.DONE;
    }

    public String getRef() {
        return ref;
    }

    public Finding getFinding() {
        return finding;
    }

    public String getDescription() {
        return description;
    }

    public boolean isMandatory() {
        return mandatory;
    }

    public ActionStatus getStatus() {
        return status;
    }

    public UserAccount getOwner() {
        return owner;
    }

    public LocalDate getDueDate() {
        return dueDate;
    }

    public String getCompletionNote() {
        return completionNote;
    }

    public Instant getCompletedAt() {
        return completedAt;
    }

    public TechnicalReview getRequestedByReview() {
        return requestedByReview;
    }
}
