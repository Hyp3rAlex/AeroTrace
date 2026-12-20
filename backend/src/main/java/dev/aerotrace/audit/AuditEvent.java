package dev.aerotrace.audit;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.Instant;

@Entity
public class AuditEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Instant occurredAt;
    private String actor;
    private String action;
    private String entityType;
    private String entityRef;
    private String findingRef;
    private String summary;
    private String source;

    protected AuditEvent() {
    }

    AuditEvent(Instant occurredAt, String actor, String action, String entityType, String entityRef,
               String findingRef, String summary) {
        this.occurredAt = occurredAt;
        this.actor = actor;
        this.action = action;
        this.entityType = entityType;
        this.entityRef = entityRef;
        this.findingRef = findingRef;
        this.summary = summary;
        this.source = "APP";
    }

    AuditEventView toView() {
        return new AuditEventView(id, occurredAt, actor, action, entityType, entityRef, findingRef, summary, source);
    }
}
