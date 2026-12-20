package dev.aerotrace.audit;

import java.time.Instant;

public record AuditEventView(Long id, Instant occurredAt, String actor, String action, String entityType,
                             String entityRef, String findingRef, String summary, String source) {
}
