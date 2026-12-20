package dev.aerotrace.asset;

import dev.aerotrace.common.BaseEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import java.time.Instant;

@Entity
public class Asset extends BaseEntity {

    private String ref;
    private String name;
    private String assetType;
    private String serialNumber;
    private String description;
    private String location;
    @Enumerated(EnumType.STRING)
    private LifecycleStatus lifecycleStatus;
    private String modelKey;
    private Instant createdAt;
    private Instant updatedAt;

    protected Asset() {
    }

    public String getRef() {
        return ref;
    }

    public String getName() {
        return name;
    }

    public String getAssetType() {
        return assetType;
    }

    public String getSerialNumber() {
        return serialNumber;
    }

    public String getDescription() {
        return description;
    }

    public String getLocation() {
        return location;
    }

    public LifecycleStatus getLifecycleStatus() {
        return lifecycleStatus;
    }

    public String getModelKey() {
        return modelKey;
    }
}
