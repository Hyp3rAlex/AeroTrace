package dev.aerotrace.audit;

import dev.aerotrace.common.PageResponse;
import dev.aerotrace.identity.UserAccount;
import java.time.Clock;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuditService {

    private final AuditEventRepository events;
    private final Clock clock;

    AuditService(AuditEventRepository events, Clock clock) {
        this.events = events;
        this.clock = clock;
    }

    /** Joins the caller's transaction, so a change and its audit event are stored together or not at all. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void record(UserAccount actor, String action, String entityType, String entityRef,
                       String findingRef, String summary) {
        events.save(new AuditEvent(clock.instant(), actor.getUsername(), action, entityType, entityRef, findingRef, summary));
    }

    @Transactional(readOnly = true)
    public List<AuditEventView> historyOf(String findingRef) {
        return events.findByFindingRefOrderByOccurredAtAscIdAsc(findingRef).stream().map(AuditEvent::toView).toList();
    }

    @Transactional(readOnly = true)
    public List<AuditEventView> historyOfRecord(String entityRef) {
        return events.findByEntityRefOrderByOccurredAtAscIdAsc(entityRef).stream().map(AuditEvent::toView).toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<AuditEventView> latest(int page, int size) {
        return PageResponse.of(events.findAllByOrderByIdDesc(PageRequest.of(page, size)), AuditEvent::toView);
    }
}
