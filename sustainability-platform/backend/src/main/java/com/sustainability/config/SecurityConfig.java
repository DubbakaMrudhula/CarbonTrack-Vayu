package com.sustainability.config;

import com.sustainability.auth.security.AuthEntryPoint;
import com.sustainability.auth.security.CustomAccessDeniedHandler;
import com.sustainability.auth.security.JwtAuthenticationFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

/**
 * Security Configuration for Vayu Backend.
 *
 * CSRF Protection is disabled because this is a stateless REST API using JWT Bearer authentication.
 * Bearer tokens are stored in the client (localStorage) and explicitly transmitted via the
 * Authorization header on every request. Standard CSRF attacks exploit automated browser cookie
 * attachment across cross-origin requests; since cookies are not used for authentication,
 * CSRF vulnerabilities do not apply.
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final AuthEntryPoint authEntryPoint;
    private final CustomAccessDeniedHandler accessDeniedHandler;

    public SecurityConfig(
        JwtAuthenticationFilter jwtAuthenticationFilter,
        AuthEntryPoint authEntryPoint,
        CustomAccessDeniedHandler accessDeniedHandler
    ) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
        this.authEntryPoint = authEntryPoint;
        this.accessDeniedHandler = accessDeniedHandler;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .cors(Customizer.withDefaults())
            .csrf(AbstractHttpConfigurer::disable)
            .exceptionHandling(exceptions -> exceptions
                .authenticationEntryPoint(authEntryPoint)
                .accessDeniedHandler(accessDeniedHandler)
            )
            .sessionManagement(session -> session
                .sessionCreationPolicy(SessionCreationPolicy.STATELESS)
            )
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/api/auth/**", "/api/public/**", "/actuator/health", "/actuator/info").permitAll()
                .requestMatchers("/api/admin/**").hasRole("ADMIN")
                .requestMatchers(
                    "/api/activities/**",
                    "/api/dashboard/**",
                    "/api/emission-factors/**",
                    "/api/users/me/preferences",
                    "/api/analytics/**",
                    "/api/recommendations/**",
                    "/api/goals/**",
                    "/api/benchmark/**",
                    "/api/badges/**",
                    "/api/notifications/**",
                    "/api/community/**",
                    "/api/leaderboard/**",
                    "/api/challenges/**",
                    "/api/organizations/**",
                    "/api/wrapped/**",
                    "/api/garden/**",
                    "/api/budget/**",
                    "/api/baseline/**",
                    "/api/crews/**",
                    "/api/geo/**"
                ).hasRole("USER")
                .requestMatchers("/api/org-portal/**").hasRole("ORGANIZATION")
                .requestMatchers("/api/support/**").hasAnyRole("USER", "ORGANIZATION")
                .requestMatchers(HttpMethod.DELETE, "/api/users/me").hasAnyRole("USER", "ORGANIZATION")
                .requestMatchers(HttpMethod.GET, "/api/users/me").hasAnyRole("USER", "ADMIN", "ORGANIZATION")
                .requestMatchers(HttpMethod.PUT, "/api/users/me").hasAnyRole("USER", "ADMIN", "ORGANIZATION")
                .requestMatchers(HttpMethod.PATCH, "/api/users/me/password").hasAnyRole("USER", "ADMIN", "ORGANIZATION")
                .anyRequest().authenticated()
            )
            .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}
