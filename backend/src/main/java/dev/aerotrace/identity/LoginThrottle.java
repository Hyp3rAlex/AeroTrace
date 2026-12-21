package dev.aerotrace.identity;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Slows down password guessing. Failed sign-ins are counted per account and network address, and per address alone.
 * Five failures for one account, or twenty from one address, within fifteen minutes block further attempts until the
 * oldest of them is fifteen minutes old. A successful sign-in clears the count of that account at that address.
 * The counts are kept in memory: a restart resets them, and several API instances would count separately.
 */
@Component
class LoginThrottle {

    static final int MAX_PER_ACCOUNT = 5;
    static final int MAX_PER_ADDRESS = 20;
    static final Duration WINDOW = Duration.ofMinutes(15);
    /** Limit for the memory used. When it is reached, unknown keys are refused instead of being forgotten. */
    static final int MAX_KEYS = 10_000;

    private static final Logger LOG = LoggerFactory.getLogger(LoginThrottle.class);

    private final Clock clock;
    private final Map<String, Deque<Instant>> failures = new HashMap<>();

    LoginThrottle(Clock clock) {
        this.clock = clock;
    }

    /** How long the caller has to wait, or empty when an attempt is allowed now. */
    synchronized Optional<Duration> blockedFor(String username, String address) {
        Instant now = clock.instant();
        String account = accountKey(username, address);
        String origin = addressKey(address);
        if (full(now) && !failures.containsKey(account)) {
            LOG.warn("Sign-in refused: too many addresses and accounts with recent failures");
            return Optional.of(WINDOW);
        }
        return wait(account, MAX_PER_ACCOUNT, now).or(() -> wait(origin, MAX_PER_ADDRESS, now));
    }

    synchronized void failed(String username, String address) {
        Instant now = clock.instant();
        for (String key : new String[] {accountKey(username, address), addressKey(address)}) {
            failures.computeIfAbsent(key, k -> new ArrayDeque<>()).addLast(now);
            prune(key, now);
        }
        if (wait(accountKey(username, address), MAX_PER_ACCOUNT, now).isPresent()) {
            LOG.warn("Sign-in blocked for {} minutes after repeated failures", WINDOW.toMinutes());
        }
    }

    synchronized void succeeded(String username, String address) {
        failures.remove(accountKey(username, address));
    }

    private Optional<Duration> wait(String key, int limit, Instant now) {
        Deque<Instant> times = prune(key, now);
        if (times == null || times.size() < limit) {
            return Optional.empty();
        }
        // blocked until so many failures have left the window that one more attempt is below the limit
        Instant oldestThatCounts = times.stream().skip(times.size() - limit).findFirst().orElseThrow();
        return Optional.of(Duration.between(now, oldestThatCounts.plus(WINDOW)));
    }

    private Deque<Instant> prune(String key, Instant now) {
        Deque<Instant> times = failures.get(key);
        if (times == null) {
            return null;
        }
        while (!times.isEmpty() && !times.peekFirst().isAfter(now.minus(WINDOW))) {
            times.removeFirst();
        }
        if (times.isEmpty()) {
            failures.remove(key);
            return null;
        }
        return times;
    }

    private boolean full(Instant now) {
        if (failures.size() < MAX_KEYS) {
            return false;
        }
        failures.keySet().removeIf(key -> {
            Deque<Instant> times = failures.get(key);
            return times.isEmpty() || !times.peekLast().isAfter(now.minus(WINDOW));
        });
        return failures.size() >= MAX_KEYS;
    }

    private static String accountKey(String username, String address) {
        String name = username == null ? "" : username.strip().toLowerCase(Locale.ROOT);
        return "account:" + name.substring(0, Math.min(name.length(), 100)) + "@" + address;
    }

    private static String addressKey(String address) {
        return "address:" + address;
    }
}
