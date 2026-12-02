

package com.mobility.userprofileservice.config;

import org.springframework.context.annotation.Bean;

import org.springframework.context.annotation.Configuration;

import org.springframework.security.config.annotation.web.builders.HttpSecurity;

import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;

import org.springframework.security.config.http.SessionCreationPolicy;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import org.springframework.security.crypto.password.PasswordEncoder;

import org.springframework.security.web.SecurityFilterChain;

@Configuration

@EnableWebSecurity

public class SecurityConfig {

    @Bean

    public SecurityFilterChain securityFilterChain(HttpSecurity http)

            throws Exception {

        http

            .csrf(csrf -> csrf.disable())

            .cors(cors -> {})

            .sessionManagement(session -> session

                .sessionCreationPolicy(SessionCreationPolicy.STATELESS)

            )

            .authorizeHttpRequests(auth -> auth

                .requestMatchers(

                    "/api/v1/users/register",

                    "/api/v1/users/*",

                    "/api/v1/users/*/passenger-profile",

                    "/api/v1/users/*/addresses",

                    "/api/v1/users/*/addresses/*",

                    "/api/v1/users/*/preferences",

                    "/actuator/health"

                ).permitAll()

                .anyRequest().denyAll()

            );

        return http.build();

    }

    @Bean

    public PasswordEncoder passwordEncoder() {

        return new BCryptPasswordEncoder();

    }

}
