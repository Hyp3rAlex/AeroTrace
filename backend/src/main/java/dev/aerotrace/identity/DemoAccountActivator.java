package dev.aerotrace.identity;

import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Seeded accounts have no password. Only the demo profile gives them one, taken from configuration. */
@Component
@Profile("demo")
class DemoAccountActivator implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoAccountActivator.class);
    private static final List<String> DEMO_ACCOUNTS = List.of("engineer", "engineer2", "reviewer", "admin");

    private final UserAccountRepository users;
    private final PasswordEncoder encoder;
    private final String password;

    DemoAccountActivator(UserAccountRepository users, PasswordEncoder encoder,
                         @Value("${aerotrace.demo.password:}") String password) {
        this.users = users;
        this.encoder = encoder;
        this.password = password;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (password.isBlank()) {
            log.warn("AEROTRACE_DEMO_PASSWORD is not set; demo accounts stay locked.");
            return;
        }
        DEMO_ACCOUNTS.forEach(name -> users.findByUsername(name)
                .filter(u -> u.getPasswordHash() == null || !encoder.matches(password, u.getPasswordHash()))
                .ifPresent(u -> u.setPasswordHash(encoder.encode(password))));
        log.info("Demo accounts are active.");
    }
}
