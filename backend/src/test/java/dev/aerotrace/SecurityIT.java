package dev.aerotrace;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

class SecurityIT extends PostgresIT {

    @Test
    void wrongPasswordAndMissingTokenAreRefused() throws Exception {
        mvc.perform(post("/api/auth/login").with(csrf()).param("username", "engineer").param("password", "wrong"))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").param("username", "engineer").param("password", PASSWORD))
                .andExpect(status().isForbidden());
    }

    @Test
    void repeatedFailedSignInsAreBlockedForThatAccountAndAddress() throws Exception {
        for (int i = 0; i < 5; i++) {
            login("engineer2", "wrong", "10.0.0.7").andExpect(status().isUnauthorized());
        }
        // blocked before the password is checked, so the right one does not help
        login("engineer2", PASSWORD, "10.0.0.7").andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                .andExpect(jsonPath("$.detail").value("Too many failed sign-ins. Try again in 15 minutes."));
        login("ENGINEER2 ", PASSWORD, "10.0.0.7").andExpect(status().isTooManyRequests());
        // the same account elsewhere and another account here are not affected
        login("engineer2", PASSWORD, "10.0.0.8").andExpect(status().isNoContent());
        login("reviewer", PASSWORD, "10.0.0.7").andExpect(status().isNoContent());
    }

    private ResultActions login(String username, String password, String address) throws Exception {
        return mvc.perform(post("/api/auth/login").with(csrf()).param("username", username).param("password", password)
                .with(request -> {
                    request.setRemoteAddr(address);
                    return request;
                }));
    }

    @Test
    void anonymousRequestsGetNoData() throws Exception {
        mvc.perform(get("/api/assets")).andExpect(status().isUnauthorized());
        mvc.perform(get("/actuator/env")).andExpect(status().is4xxClientError());
        mvc.perform(get("/actuator/health")).andExpect(status().isOk());
    }

    @Test
    void writesNeedTheEngineerRoleAndACsrfToken() throws Exception {
        String body = """
                {"componentRef":"CMP-0012","requirementRef":"REQ-0106","performedOn":"2026-01-01","observation":"x","outcome":"PASS"}""";
        postAs("reviewer", "/api/inspections", body).andExpect(status().isForbidden());
        postAs("admin", "/api/inspections", body).andExpect(status().isForbidden());
        mvc.perform(post("/api/inspections").with(user("engineer").roles("ENGINEER"))
                .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isForbidden());
    }

    @Test
    void auditLogIsOnlyForReviewersAndAdministrators() throws Exception {
        getAs("engineer", "/api/audit").andExpect(status().isForbidden());
        getAs("reviewer", "/api/audit").andExpect(status().isOk());
        getAs("admin", "/api/audit?size=2").andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(2));
        getAs("admin", "/api/audit?size=1000").andExpect(status().isBadRequest());
    }
}
