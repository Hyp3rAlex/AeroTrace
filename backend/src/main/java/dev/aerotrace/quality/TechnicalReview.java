package dev.aerotrace.quality;

import dev.aerotrace.common.BaseEntity;
import dev.aerotrace.identity.UserAccount;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.ManyToOne;
import java.time.Instant;

/** One row per submission. A rejected review stays as history and the next submission creates a new one. */
@Entity
public class TechnicalReview extends BaseEntity {

    private String ref;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Finding finding;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Inspection evidenceInspection;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private UserAccount submittedBy;
    private Instant submittedAt;
    private String submissionNote;
    @ManyToOne(fetch = FetchType.LAZY)
    private UserAccount reviewer;
    @Enumerated(EnumType.STRING)
    private ReviewOutcome outcome;
    private String comment;
    private Instant decidedAt;

    protected TechnicalReview() {
    }

    TechnicalReview(String ref, Finding finding, Inspection evidence, UserAccount submittedBy, String note, Instant now) {
        this.ref = ref;
        this.finding = finding;
        this.evidenceInspection = evidence;
        this.submittedBy = submittedBy;
        this.submissionNote = note;
        this.submittedAt = now;
    }

    void decide(ReviewOutcome outcome, UserAccount reviewer, String comment, Instant now) {
        this.outcome = outcome;
        this.reviewer = reviewer;
        this.comment = comment;
        this.decidedAt = now;
    }

    public String getRef() {
        return ref;
    }

    public Finding getFinding() {
        return finding;
    }

    public Inspection getEvidenceInspection() {
        return evidenceInspection;
    }

    public UserAccount getSubmittedBy() {
        return submittedBy;
    }

    public Instant getSubmittedAt() {
        return submittedAt;
    }

    public String getSubmissionNote() {
        return submissionNote;
    }

    public UserAccount getReviewer() {
        return reviewer;
    }

    public ReviewOutcome getOutcome() {
        return outcome;
    }

    public String getComment() {
        return comment;
    }

    public Instant getDecidedAt() {
        return decidedAt;
    }
}
