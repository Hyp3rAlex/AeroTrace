package dev.aerotrace.identity;

import dev.aerotrace.common.ApiException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/** Resolves the signed-in account. Services use it so the actor never comes from request data. */
@Component
public class CurrentUser {

    private final UserAccountRepository users;

    CurrentUser(UserAccountRepository users) {
        this.users = users;
    }

    public UserAccount get() {
        String username = SecurityContextHolder.getContext().getAuthentication().getName();
        return byUsername(username);
    }

    /** Looks up an account that work can be assigned to. */
    public UserAccount assignable(String username) {
        UserAccount user = byUsername(username);
        if (!user.isEnabled() || user.getRole() != Role.ENGINEER) {
            throw ApiException.invalid("Work can only be assigned to an active engineer.");
        }
        return user;
    }

    private UserAccount byUsername(String username) {
        return users.findByUsername(username).orElseThrow(() -> ApiException.notFound("User", username));
    }
}
