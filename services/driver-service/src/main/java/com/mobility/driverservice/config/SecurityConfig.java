
package com.mobility.driverservice.config;

import java.io.InputStream;
import java.security.Key;
import java.security.KeyStore;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.Resource;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtIssuerValidator;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.web.SecurityFilterChain;

import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.source.ImmutableJWKSet;
import com.nimbusds.jose.jwk.source.JWKSource;
import com.nimbusds.jose.proc.SecurityContext;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Value("${security.jwt.keystore-location}")
    private Resource keyStoreResource;

    @Value("${security.jwt.keystore-password}")
    private String keyStorePassword;

    @Value("${security.jwt.key-alias}")
    private String keyAlias;

    @Value("${security.jwt.issuer}")
    private String issuer;

    @Value("${security.jwt.audience}")
    private String audience;

    @Bean
    public KeyStore keyStore() throws Exception {

        KeyStore keyStore = KeyStore.getInstance("PKCS12");

        try (InputStream inputStream =
                     keyStoreResource.getInputStream()) {

            keyStore.load(
                    inputStream,
                    keyStorePassword.toCharArray()
            );
        }

        return keyStore;
    }

    @Bean
    public RSAPrivateKey jwtPrivateKey(KeyStore keyStore)
            throws Exception {

        Key key = keyStore.getKey(
                keyAlias,
                keyStorePassword.toCharArray()
        );

        if (!(key instanceof RSAPrivateKey)) {
            throw new IllegalStateException(
                    "Configured JWT keystore alias does not contain an RSA private key."
            );
        }

        return (RSAPrivateKey) key;
    }

    @Bean
    public RSAPublicKey jwtPublicKey(KeyStore keyStore)
            throws Exception {

        if (keyStore.getCertificate(keyAlias) == null) {
            throw new IllegalStateException(
                    "JWT certificate not found for alias: " + keyAlias
            );
        }

        if (!(keyStore.getCertificate(keyAlias).getPublicKey()
                instanceof RSAPublicKey)) {
            throw new IllegalStateException(
                    "Configured JWT certificate does not contain an RSA public key."
            );
        }

        return (RSAPublicKey) keyStore
                .getCertificate(keyAlias)
                .getPublicKey();
    }

    @Bean
    public JwtEncoder jwtEncoder(
            RSAPublicKey publicKey,
            RSAPrivateKey privateKey) {

        RSAKey rsaKey = new RSAKey.Builder(publicKey)
                .privateKey(privateKey)
                .keyID(keyAlias)
                .build();

        JWKSource<SecurityContext> jwkSource =
                new ImmutableJWKSet<>(
                        new JWKSet(rsaKey)
                );

        return new NimbusJwtEncoder(jwkSource);
    }

    @Bean
    public JwtDecoder jwtDecoder(
            RSAPublicKey publicKey) {

        NimbusJwtDecoder decoder =
                NimbusJwtDecoder.withPublicKey(publicKey)
                        .signatureAlgorithm(SignatureAlgorithm.RS256)
                        .build();

        OAuth2TokenValidator<Jwt> audienceValidator =
                jwt -> {

                    List<String> tokenAudiences =
                            jwt.getAudience();

                    if (tokenAudiences != null
                            && tokenAudiences.contains(audience)) {

                        return OAuth2TokenValidatorResult.success();
                    }

                    return OAuth2TokenValidatorResult.failure(
                            new OAuth2Error(
                                    "invalid_token",
                                    "Token audience is invalid.",
                                    null
                            )
                    );
                };

        decoder.setJwtValidator(
                new DelegatingOAuth2TokenValidator<>(
                        new JwtTimestampValidator(),
                        new JwtIssuerValidator(issuer),
                        audienceValidator
                )
        );

        return decoder;
    }

    @Bean
    public JwtAuthenticationConverter jwtAuthenticationConverter() {

        JwtGrantedAuthoritiesConverter authoritiesConverter =
                new JwtGrantedAuthoritiesConverter();

        authoritiesConverter.setAuthoritiesClaimName("roles");
        authoritiesConverter.setAuthorityPrefix("ROLE_");

        JwtAuthenticationConverter authenticationConverter =
                new JwtAuthenticationConverter();

        authenticationConverter.setJwtGrantedAuthoritiesConverter(
                authoritiesConverter
        );

        return authenticationConverter;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http) throws Exception {

        http
                .cors(Customizer.withDefaults())

                .csrf(csrf -> csrf.disable())

                .sessionManagement(session ->
                        session.sessionCreationPolicy(
                                SessionCreationPolicy.STATELESS
                        )
                )

                .authorizeHttpRequests(auth -> auth

                        .requestMatchers("/actuator/health")
                        .permitAll()

                        .requestMatchers(
                                org.springframework.http.HttpMethod.POST,
                                "/api/v1/drivers/register"
                        )
                        .hasRole("DRIVER_APPLICANT")

                        .requestMatchers(
                                "/api/v1/driver/documents/**"
                        )
                        .hasAnyRole(
                                "DRIVER_APPLICANT",
                                "DRIVER"
                        )

                        .requestMatchers(
                                "/api/v1/driver/selfie/**"
                        )
                        .hasAnyRole(
                                "DRIVER_APPLICANT",
                                "DRIVER"
                        )

                        .requestMatchers(
                                "/api/v1/driver/admin/kyc/**"
                        )
                        .hasRole("ADMIN")

                        .requestMatchers(
                                "/api/v1/driver/kyc/**"
                        )
                        .hasAnyRole(
                                "DRIVER_APPLICANT",
                                "DRIVER"
                        )

                        .anyRequest()
                        .hasRole("DRIVER")
                )

                .oauth2ResourceServer(oauth2 ->
                        oauth2.jwt(jwt ->
                                jwt.jwtAuthenticationConverter(
                                        jwtAuthenticationConverter()
                                )
                        )
                );

        return http.build();
    }
}
