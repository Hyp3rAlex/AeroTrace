package dev.aerotrace.identity;

import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class UserController {

    private final UserAccountRepository users;
    private final CurrentUser currentUser;

    UserController(UserAccountRepository users, CurrentUser currentUser) {
        this.users = users;
        this.currentUser = currentUser;
    }

    @GetMapping("/api/auth/me")
    UserView me() {
        return UserView.of(currentUser.get());
    }

    @GetMapping("/api/users")
    List<UserView> list() {
        return users.findByEnabledTrueOrderByDisplayName().stream().map(UserView::of).toList();
    }
}
