package dev.aerotrace.identity;

import dev.aerotrace.common.BaseEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

@Entity
@Table(name = "app_user")
public class UserAccount extends BaseEntity {

    private String username;
    private String displayName;
    @Enumerated(EnumType.STRING)
    private Role role;
    private String passwordHash;
    private boolean enabled;

    protected UserAccount() {
    }

    public UserAccount(String username, String displayName, Role role) {
        this.username = username;
        this.displayName = displayName;
        this.role = role;
        this.enabled = true;
    }

    public String getUsername() {
        return username;
    }

    public String getDisplayName() {
        return displayName;
    }

    public Role getRole() {
        return role;
    }

    public boolean isEnabled() {
        return enabled;
    }

    String getPasswordHash() {
        return passwordHash;
    }

    void setPasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }
}
