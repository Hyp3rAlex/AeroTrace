package dev.aerotrace;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.CookieManager;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;

/** Uses real HTTP, because MockMvc's csrf() helper replaces the cookie token store that matters here. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "aerotrace.demo.password=" + PostgresIT.PASSWORD)
class SignInHttpIT extends PostgresIT {

    @LocalServerPort
    private int port;

    private final CookieManager cookies = new CookieManager();
    private final HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).build();

    @Test
    void cookieSessionLifecycle() throws Exception {
        assertThat(send("GET", "/api/auth/csrf", null).statusCode()).isEqualTo(204);
        assertThat(cookie("XSRF-TOKEN")).isNotNull();

        assertThat(send("POST", "/api/auth/login", "username=engineer&password=wrong").statusCode()).isEqualTo(401);
        assertThat(send("GET", "/api/auth/me", null).statusCode()).isEqualTo(401);

        send("GET", "/api/auth/csrf", null);
        assertThat(send("POST", "/api/auth/login", "username=engineer&password=" + PASSWORD).statusCode()).isEqualTo(204);
        assertThat(cookie("JSESSIONID").isHttpOnly()).isTrue();

        HttpResponse<String> me = send("GET", "/api/auth/me", null);
        assertThat(me.statusCode()).isEqualTo(200);
        assertThat(me.body()).contains("\"role\":\"ENGINEER\"").doesNotContainIgnoringCase("password");
        assertThat(send("GET", "/api/docs/openapi", null).body()).contains("/api/findings/{ref}/transitions");

        assertThat(send("POST", "/api/auth/logout", "").statusCode()).isEqualTo(204);
        assertThat(send("GET", "/api/auth/me", null).statusCode()).isEqualTo(401);
    }

    private HttpResponse<String> send(String method, String path, String form) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path));
        if (cookie("XSRF-TOKEN") != null) {
            request.header("X-XSRF-TOKEN", cookie("XSRF-TOKEN").getValue());
        }
        if (form != null) {
            request.header("Content-Type", "application/x-www-form-urlencoded");
        }
        return http.send(request.method(method, form == null ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(form)).build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpCookie cookie(String name) {
        return cookies.getCookieStore().getCookies().stream().filter(c -> c.getName().equals(name)).findFirst().orElse(null);
    }
}
