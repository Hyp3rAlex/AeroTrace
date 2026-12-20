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
public class Finding extends BaseEntity {

    private String ref;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Inspection inspection;
    private String title;
    private String description;
    @Enumerated(EnumType.STRING)
    private Severity severity;
    @Enumerated(EnumType.STRING)
    private FindingStatus status;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private UserAccount owner;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private UserAccount createdBy;
    private LocalDate dueDate;
    private Instant createdAt;
    private Instant updatedAt;
    private Instant resolvedAt;

    protected Finding() {
    }

    Finding(String ref, Inspection inspection, UserAccount createdBy, Instant now) {
        this.ref = ref;
        this.inspection = inspection;
        this.createdBy = createdBy;
        this.status = FindingStatus.OPEN;
        this.createdAt = now;
        this.updatedAt = now;
    }

    void describe(String title, String description, Severity severity, UserAccount owner, LocalDate dueDate, Instant now) {
        this.title = title;
        this.description = description;
        this.severity = severity;
        this.owner = owner;
        this.dueDate = dueDate;
        this.updatedAt = now;
    }

    /** Only FindingService calls this, after FindingWorkflow has allowed the command. */
    void moveTo(FindingStatus next, Instant now) {
        this.status = next;
        this.resolvedAt = next == FindingStatus.RESOLVED ? now : null;
        this.updatedAt = now;
    }

    /** Raises the version when related actions change, so a parallel submit or review conflicts. */
    void touch(Instant now) {
        this.updatedAt = now;
    }

    public String getRef() {
        return ref;
    }

    public Inspection getInspection() {
        return inspection;
    }

    public String getTitle() {
        return title;
    }

    public String getDescription() {
        return description;
    }

    public Severity getSeverity() {
        return severity;
    }

    public FindingStatus getStatus() {
        return status;
    }

    public UserAccount getOwner() {
        return owner;
    }

    public UserAccount getCreatedBy() {
        return createdBy;
    }

    public LocalDate getDueDate() {
        return dueDate;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public Instant getResolvedAt() {
        return resolvedAt;
    }
}
