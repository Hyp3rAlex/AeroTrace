package dev.aerotrace.asset;

import dev.aerotrace.common.BaseEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OrderBy;
import java.util.LinkedHashSet;
import java.util.Set;

@Entity
public class AssetComponent extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Asset asset;
    @ManyToOne(fetch = FetchType.LAZY)
    private AssetComponent parent;
    private String ref;
    private String meshKey;
    private String name;
    private String description;
    private int sortIndex;
    @ManyToMany
    @JoinTable(name = "component_requirement", joinColumns = @JoinColumn(name = "component_id"),
            inverseJoinColumns = @JoinColumn(name = "requirement_id"))
    @OrderBy("ref")
    private Set<Requirement> requirements = new LinkedHashSet<>();

    protected AssetComponent() {
    }

    public Asset getAsset() {
        return asset;
    }

    public String getRef() {
        return ref;
    }

    public String getMeshKey() {
        return meshKey;
    }

    public String getName() {
        return name;
    }

    public String getDescription() {
        return description;
    }

    public Set<Requirement> getRequirements() {
        return requirements;
    }
}
