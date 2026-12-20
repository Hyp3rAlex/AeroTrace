package dev.aerotrace.identity;

public record UserView(String username, String displayName, Role role) {

    public static UserView of(UserAccount user) {
        return user == null ? null : new UserView(user.getUsername(), user.getDisplayName(), user.getRole());
    }
}
