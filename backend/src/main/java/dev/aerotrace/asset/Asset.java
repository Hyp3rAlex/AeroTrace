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

    /** Reference, serial number, type and 3D model identify the asset and are not changed here. */
    public void describe(String name, String description, String location, LifecycleStatus lifecycleStatus, Instant now) {
        this.name = name;
        this.description = description;
        this.location = location;
        this.lifecycleStatus = lifecycleStatus;
        this.updatedAt = now;
    }
}
