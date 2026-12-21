package dev.aerotrace.identity;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

class LoginThrottleTest {

    private Instant now = Instant.parse("2026-03-02T09:00:00Z");
    private final LoginThrottle throttle = new LoginThrottle(new Clock() {
        @Override
        public Instant instant() {
            return now;
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }
    });

    private void fail(String name, String address, int times, Duration apart) {
        for (int i = 0; i < times; i++) {
            throttle.failed(name, address);
            now = now.plus(apart);
        }
    }

    @Test
    void fifthFailureBlocksUntilTheFirstLeavesTheWindow() {
        fail("engineer", "a", 4, Duration.ofMinutes(1));
        assertThat(throttle.blockedFor("engineer", "a")).isEmpty();
        fail("engineer", "a", 1, Duration.ZERO);
        // failures at minutes 0 to 4, now is minute 4: the first one counts until minute 15
        assertThat(throttle.blockedFor("engineer", "a")).contains(Duration.ofMinutes(11));
        now = now.plus(Duration.ofMinutes(11));
        assertThat(throttle.blockedFor("engineer", "a")).isEmpty();
    }

    @Test
    void successClearsTheAccountButNotTheAddress() {
        fail("engineer", "a", 4, Duration.ZERO);
        throttle.succeeded("engineer", "a");
        fail("engineer", "a", 4, Duration.ZERO);
        assertThat(throttle.blockedFor("engineer", "a")).isEmpty();
        fail("someone", "a", 12, Duration.ZERO);
        assertThat(throttle.blockedFor("reviewer", "a")).contains(LoginThrottle.WINDOW);
        assertThat(throttle.blockedFor("reviewer", "b")).isEmpty();
    }

    @Test
    void namesAreComparedWithoutCaseAndSpaces() {
        fail(" Engineer", "a", 5, Duration.ZERO);
        assertThat(throttle.blockedFor("engineer ", "a")).isPresent();
        assertThat(throttle.blockedFor(null, "a")).isEmpty();
    }

    @Test
    void refusesNewKeysWhenMemoryIsFullOfRecentFailures() {
        for (int i = 0; i < LoginThrottle.MAX_KEYS / 2; i++) {
            throttle.failed("user" + i, "address" + i);
        }
        assertThat(throttle.blockedFor("user0", "address0")).isEmpty();
        assertThat(throttle.blockedFor("new", "elsewhere")).contains(LoginThrottle.WINDOW);
        now = now.plus(LoginThrottle.WINDOW);
        assertThat(throttle.blockedFor("new", "elsewhere")).isEmpty();
    }
}
