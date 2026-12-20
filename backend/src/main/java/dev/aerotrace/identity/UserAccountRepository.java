package dev.aerotrace.identity;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserAccountRepository extends JpaRepository<UserAccount, java.util.UUID> {

    Optional<UserAccount> findByUsername(String username);

    List<UserAccount> findByEnabledTrueOrderByDisplayName();
}
