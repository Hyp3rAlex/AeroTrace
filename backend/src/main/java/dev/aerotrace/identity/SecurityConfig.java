package dev.aerotrace.identity;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler;

/**
 * Same-origin session cookie plus CSRF token (cookie XSRF-TOKEN, header X-XSRF-TOKEN).
 * Spring's own login filter handles session fixation and token rotation. Failed sign-ins are throttled.
 */
@Configuration
class SecurityConfig {

    @Bean
    SecurityFilterChain api(HttpSecurity http, LoginThrottle throttle) throws Exception {
        return http
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/actuator/health/**", "/actuator/info").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/auth/csrf").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/audit").hasAnyRole("REVIEWER", "ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/inspections", "/api/findings",
                                "/api/findings/*/actions", "/api/actions/*/complete", "/api/requirements/*/tests").hasRole("ENGINEER")
                        .requestMatchers(HttpMethod.DELETE, "/api/requirements/*/tests").hasRole("ENGINEER")
                        .requestMatchers(HttpMethod.PUT, "/api/findings/*", "/api/assets/*").hasRole("ENGINEER")
                        // transitions are role-checked per command by FindingWorkflow
                        .requestMatchers(HttpMethod.POST, "/api/findings/*/transitions").hasAnyRole("ENGINEER", "REVIEWER")
                        .requestMatchers(HttpMethod.POST, "/api/planning/decisions/*/decide").hasRole("REVIEWER")
                        .requestMatchers(HttpMethod.POST, "/api/planning/work-packages", "/api/planning/risks", "/api/planning/decisions")
                        .hasRole("ENGINEER")
                        .requestMatchers(HttpMethod.PUT, "/api/planning/**").hasRole("ENGINEER")
                        .requestMatchers(HttpMethod.POST, "/api/verification/runs").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/**").authenticated()
                        .anyRequest().denyAll())
                .csrf(csrf -> csrf.spa())
                .addFilterBefore(new LoginThrottleFilter(throttle), UsernamePasswordAuthenticationFilter.class)
                .formLogin(login -> login
                        .loginProcessingUrl("/api/auth/login")
                        .successHandler((req, res, auth) -> {
                            throttle.succeeded(req.getParameter("username"), req.getRemoteAddr());
                            res.setStatus(HttpStatus.NO_CONTENT.value());
                        })
                        .failureHandler((req, res, ex) -> {
                            throttle.failed(req.getParameter("username"), req.getRemoteAddr());
                            res.setStatus(HttpStatus.UNAUTHORIZED.value());
                        }))
                .logout(logout -> logout
                        .logoutUrl("/api/auth/logout")
                        .logoutSuccessHandler(new HttpStatusReturningLogoutSuccessHandler(HttpStatus.NO_CONTENT)))
                .exceptionHandling(ex -> ex.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
                .build();
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    UserDetailsService userDetailsService(UserAccountRepository users) {
        return username -> users.findByUsername(username)
                .filter(u -> u.getPasswordHash() != null)
                .map(u -> User.withUsername(u.getUsername()).password(u.getPasswordHash())
                        .roles(u.getRole().name()).disabled(!u.isEnabled()).build())
                .orElseThrow(() -> new UsernameNotFoundException("Unknown account"));
    }
}
