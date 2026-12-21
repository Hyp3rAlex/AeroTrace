package dev.aerotrace.audit;

import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.repository.Repository;

/** Deliberately exposes no update or delete operation. */
interface AuditEventRepository extends Repository<AuditEvent, Long> {

    AuditEvent save(AuditEvent event);

    Page<AuditEvent> findAllByOrderByIdDesc(Pageable pageable);

    List<AuditEvent> findByFindingRefOrderByOccurredAtAscIdAsc(String findingRef);

    List<AuditEvent> findByEntityRefOrderByOccurredAtAscIdAsc(String entityRef);
}
