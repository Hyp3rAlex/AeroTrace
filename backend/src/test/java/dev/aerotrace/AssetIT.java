package dev.aerotrace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;

class AssetIT extends PostgresIT {

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void engineerEditsDescriptiveFieldsWithVersionAndAudit() throws Exception {
        Integer version = read(getAs("engineer", "/api/assets/AT-0044"), "$.version");
        String name = read(getAs("engineer", "/api/assets/AT-0044"), "$.name");
        update("engineer", "AT-0044", version, name, "Hall 2, bay 4", "IN_STORAGE").andExpect(status().isOk())
                .andExpect(jsonPath("$.location").value("Hall 2, bay 4")).andExpect(jsonPath("$.lifecycleStatus").value("IN_STORAGE"))
                .andExpect(jsonPath("$.version").value(version + 1)).andExpect(jsonPath("$.serialNumber").value("SYN-CAS-044"));
        update("engineer", "AT-0044", version, name, "Hall 3", "ACTIVE").andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("select count(*) from audit_event where entity_ref = 'AT-0044' and action = 'ASSET_UPDATED'", Long.class))
                .isEqualTo(1);
        // saving the same values again changes nothing and writes no entry
        update("engineer", "AT-0044", version + 1, name, "Hall 2, bay 4", "IN_STORAGE").andExpect(jsonPath("$.version").value(version + 1));
        update("engineer", "AT-0044", version + 1, name, "Hall 2, bay 4", "ACTIVE").andExpect(status().isOk());
    }

    @Test
    void assetWithActiveFindingsCannotBeRetired() throws Exception {
        Integer version = read(getAs("engineer", "/api/assets/AT-0042"), "$.version");
        update("engineer", "AT-0042", version, "Turbofan display assembly", "Stand", "RETIRED").andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value(containsString("not resolved yet")));
        assertThat(jdbc.queryForObject("select lifecycle_status from asset where ref = 'AT-0042'", String.class)).isNotEqualTo("RETIRED");
    }

    @Test
    void onlyEngineersEditAndInputIsValidated() throws Exception {
        for (String who : List.of("reviewer", "admin")) {
            update(who, "AT-0043", 0, "x", "y", "ACTIVE").andExpect(status().isForbidden());
        }
        update("engineer", "AT-0043", 0, " ", "y", "ACTIVE").andExpect(status().isBadRequest()).andExpect(jsonPath("$.fields.name").exists());
        update("engineer", "AT-9999", 0, "x", "y", "ACTIVE").andExpect(status().isNotFound());
    }

    @Test
    void needsAttentionPicksTheMostUrgentAssetOfAllPages() throws Exception {
        List<Map<String, Object>> all = read(getAs("engineer", "/api/assets?size=100"), "$.items");
        Map<String, Object> expected = all.stream().min(Comparator
                .comparing((Map<String, Object> a) -> -((Number) a.get("overdueFindings")).intValue())
                .thenComparing(a -> -((Number) a.get("activeFindings")).intValue())
                .thenComparing(a -> Boolean.TRUE.equals(a.get("hasModel")) ? 0 : 1)
                .thenComparing(a -> (String) a.get("ref"))).orElseThrow();
        getAs("engineer", "/api/assets/needs-attention").andExpect(status().isOk()).andExpect(jsonPath("$.ref").value(expected.get("ref")));
        getAs("engineer", "/api/assets?size=1&page=1").andExpect(jsonPath("$.items.length()").value(1)).andExpect(jsonPath("$.total").value(all.size()));
    }

    private ResultActions update(String who, String ref, int version, String name, String location, String state) throws Exception {
        return putAs(who, "/api/assets/" + ref, """
                {"version":%d,"name":"%s","description":"Synthetic demonstration asset.","location":"%s","lifecycleStatus":"%s"}"""
                .formatted(version, name, location, state));
    }
}
