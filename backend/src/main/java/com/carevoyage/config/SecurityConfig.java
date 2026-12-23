package com.carevoyage.config;

import com.carevoyage.common.error.ProblemResponder;
import com.carevoyage.common.ratelimit.RateLimitFilter;
import com.carevoyage.common.security.AuthUserConverter;
import com.carevoyage.common.security.CookieCsrfFilter;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.security.autoconfigure.actuate.web.servlet.EndpointRequest;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {
    private static final String[] PUBLIC = {
            "/api/v1/public/**", "/api/v1/webhooks/**", "/api/v1/files/**", "/actuator/health/**", "/error",
            "/api/v1/auth/register", "/api/v1/auth/verify-email", "/api/v1/auth/resend-code", "/api/v1/auth/login",
            "/api/v1/auth/mfa/verify", "/api/v1/auth/mfa/setup", "/api/v1/auth/mfa/enable", "/api/v1/auth/refresh",
            "/api/v1/auth/logout", "/api/v1/auth/forgot-password", "/api/v1/auth/reset-password",
            "/api/v1/ai/assistant", "/api/v1/ai/hospital-discovery", "/api/v1/ai/cost-explainer", "/api/v1/dev/**"};
    private static final String[] API_DOCS = {"/swagger-ui.html", "/swagger-ui/**", "/v3/api-docs/**"};

    private final CareVoyageProperties properties;

    @Bean
    SecurityFilterChain apiSecurity(HttpSecurity http, AuthUserConverter converter, ProblemResponder problems,
                                    RateLimitFilter rateLimitFilter, CookieCsrfFilter cookieCsrfFilter) throws Exception {
        boolean docs = properties.security().apiDocsEnabled();
        http
                // Requests are authorized by a bearer header, which a browser never attaches by itself.
                // The two cookie-authenticated endpoints are covered by CookieCsrfFilter.
                .csrf(AbstractHttpConfigurer::disable)
                .cors(cors -> cors.configurationSource(corsSource()))
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .httpBasic(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable)
                .headers(headers -> headers
                        .contentSecurityPolicy(csp -> csp.policyDirectives(docs
                                ? "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'"
                                : "default-src 'none'; frame-ancestors 'none'"))
                        .referrerPolicy(r -> r.policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.NO_REFERRER)))
                .authorizeHttpRequests(auth -> {
                    auth.requestMatchers(PUBLIC).permitAll();
                    if (docs) {
                        auth.requestMatchers(API_DOCS).permitAll();
                    } else {
                        auth.requestMatchers(API_DOCS).denyAll();
                    }
                    auth.requestMatchers("/api/v1/admin/**").hasRole("SUPER_ADMIN")
                            .requestMatchers("/api/v1/agency/**").hasAnyRole("AGENCY_COORDINATOR", "SUPER_ADMIN")
                            .requestMatchers("/api/v1/patient/**").hasRole("PATIENT")
                            .requestMatchers("/api/v1/hospital/**").hasRole("HOSPITAL_ADMIN")
                            .requestMatchers("/api/v1/doctor/**").hasRole("DOCTOR")
                            .requestMatchers("/api/v1/travel-partner/**").hasRole("TRAVEL_PARTNER")
                            // Figures for Prometheus. This only matches on the internal management port, never on the port of the API.
                            .requestMatchers(EndpointRequest.to("info", "prometheus")).permitAll()
                            .requestMatchers("/actuator/**").denyAll()
                            .anyRequest().authenticated();
                })
                .oauth2ResourceServer(server -> server
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(converter))
                        .authenticationEntryPoint(problems)
                        .accessDeniedHandler(problems))
                .exceptionHandling(e -> e.authenticationEntryPoint(problems).accessDeniedHandler(problems))
                .addFilterBefore(rateLimitFilter, UsernamePasswordAuthenticationFilter.class)
                .addFilterBefore(cookieCsrfFilter, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    private CorsConfigurationSource corsSource() {
        CorsConfiguration cors = new CorsConfiguration();
        // The website calls the API through its own address. The proxy in front may hide that address from this server.
        List<String> origins = new ArrayList<>(properties.security().allowedOrigins() == null ? List.of() : properties.security().allowedOrigins());
        URI website = URI.create(properties.publicUrl());
        origins.add(website.getScheme() + "://" + website.getAuthority());
        cors.setAllowedOrigins(origins);
        cors.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE"));
        cors.setAllowedHeaders(List.of("Authorization", "Content-Type", "X-CSRF-Token"));
        cors.setAllowCredentials(true);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", cors);
        return source;
    }

    /** Argon2id with the parameters recommended by Spring Security. */
    @Bean
    PasswordEncoder passwordEncoder() {
        return Argon2PasswordEncoder.defaultsForSpringSecurity_v5_8();
    }

    @Bean
    JwtEncoder jwtEncoder() {
        return new NimbusJwtEncoder(new ImmutableSecret<>(jwtKey()));
    }

    @Bean
    JwtDecoder jwtDecoder() {
        return NimbusJwtDecoder.withSecretKey(jwtKey()).macAlgorithm(MacAlgorithm.HS256).build();
    }

    private SecretKey jwtKey() {
        return new SecretKeySpec(properties.security().jwtSecret().getBytes(StandardCharsets.UTF_8), "HmacSHA256");
    }

    /** The filters run inside the security chain only, not a second time as plain servlet filters. */
    @Bean
    FilterRegistrationBean<RateLimitFilter> rateLimitRegistration(RateLimitFilter filter) {
        FilterRegistrationBean<RateLimitFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    FilterRegistrationBean<CookieCsrfFilter> cookieCsrfRegistration(CookieCsrfFilter filter) {
        FilterRegistrationBean<CookieCsrfFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }
}
