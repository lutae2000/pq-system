package com.cheil.cheil_be.config.security;

import jakarta.servlet.DispatcherType;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import lombok.RequiredArgsConstructor;

/**
 * Spring Security filter chain and password encoder configuration.
 */
@Configuration
@EnableConfigurationProperties(AppSecurityProperties.class)
@RequiredArgsConstructor
public class SecurityConfig {

    private final ServiceHeaderAuthenticationFilter serviceHeaderAuthenticationFilter;
    private final LoginJwtAuthenticationFilter loginJwtAuthenticationFilter;
    private final ObjectProvider<MenuPermissionAuthorizationFilter> menuPermissionAuthorizationFilterProvider;
    private final AppSecurityProperties appSecurityProperties;

    @Bean
    public SecurityFilterChain apiSecurityFilterChain(HttpSecurity http) throws Exception {
        String[] excludedPaths = appSecurityProperties.filter().excludedPaths().toArray(String[]::new);
        var security = http
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(authorize -> authorize
                        // SSE 완료를 위한 비동기 디스패치다. 최초 구독 요청은 아래 인증 규칙을 따른다.
                        .requestMatchers(request -> request.getDispatcherType() == DispatcherType.ASYNC
                                && request.getRequestURI().equals(request.getContextPath() + "/system/notices/events")).permitAll()
                        .requestMatchers(excludedPaths).permitAll()
                        .anyRequest().authenticated()
                )
                .addFilterBefore(serviceHeaderAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
                .addFilterAfter(loginJwtAuthenticationFilter, ServiceHeaderAuthenticationFilter.class);
        MenuPermissionAuthorizationFilter menuPermissionAuthorizationFilter = menuPermissionAuthorizationFilterProvider.getIfAvailable();
        if (menuPermissionAuthorizationFilter != null) {
            security.addFilterAfter(menuPermissionAuthorizationFilter, LoginJwtAuthenticationFilter.class);
        }
        return security.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        AppSecurityProperties.Cors properties = appSecurityProperties.cors();

        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(properties.allowedOrigins());
        configuration.setAllowedOriginPatterns(properties.allowedOriginPatterns());
        configuration.setAllowedMethods(properties.allowedMethods());
        configuration.setAllowedHeaders(properties.allowedHeaders());
        configuration.setExposedHeaders(properties.exposedHeaders());
        configuration.setAllowCredentials(properties.allowCredentials());
        configuration.setMaxAge(properties.maxAge());

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }
}
