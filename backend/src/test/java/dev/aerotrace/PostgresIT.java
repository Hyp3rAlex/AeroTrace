package dev.aerotrace;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** Base for integration tests: full application, real migrations and one shared PostgreSQL container. */
@SpringBootTest(properties = "aerotrace.demo.password=" + PostgresIT.PASSWORD)
@AutoConfigureMockMvc
@ActiveProfiles("demo")
abstract class PostgresIT {

    static final String PASSWORD = "integration-test-only";

    @ServiceConnection
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:17-alpine");

    static {
        POSTGRES.start();
    }

    @Autowired
    protected MockMvc mvc;

    protected ResultActions getAs(String who, String url, Object... vars) throws Exception {
        return mvc.perform(get(url, vars).with(user(who).roles(role(who))));
    }

    protected ResultActions postAs(String who, String url, String json) throws Exception {
        return mvc.perform(post(url).with(user(who).roles(role(who))).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }

    protected ResultActions putAs(String who, String url, String json) throws Exception {
        return mvc.perform(put(url).with(user(who).roles(role(who))).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }

    protected static <T> T read(ResultActions result, String path) throws Exception {
        return JsonPath.read(result.andReturn().getResponse().getContentAsString(), path);
    }

    private static String role(String who) {
        return who.startsWith("engineer") ? "ENGINEER" : who.toUpperCase();
    }
}
