package com.mobility.driverservice.config;

import static org.junit.jupiter.api.Assertions.*;

import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;

import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.source.ImmutableJWKSet;
import com.nimbusds.jose.jwk.source.JWKSource;
import com.nimbusds.jose.proc.SecurityContext;

class SecurityConfigJwtValidationTest {

    private static final String ISSUER = "https://yellaride.test";
    private static final String AUDIENCE = "yellaride-test";
    private static final String SUBJECT =
            "11111111-1111-1111-1111-111111111111";

    private SecurityConfig securityConfig;
    private RSAPublicKey publicKey;
    private RSAPrivateKey privateKey;
    private JwtEncoder encoder;
    private JwtDecoder decoder;

    @BeforeEach
    void setUp() throws Exception {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);

        KeyPair keyPair = generator.generateKeyPair();

        publicKey = (RSAPublicKey) keyPair.getPublic();
        privateKey = (RSAPrivateKey) keyPair.getPrivate();

        securityConfig = new SecurityConfig();
        org.springframework.test.util.ReflectionTestUtils.setField(
                securityConfig, "issuer", ISSUER);
        org.springframework.test.util.ReflectionTestUtils.setField(
                securityConfig, "audience", AUDIENCE);

        RSAKey rsaKey = new RSAKey.Builder(publicKey)
                .privateKey(privateKey)
                .keyID("test-key")
                .build();

        JWKSource<SecurityContext> jwkSource =
                new ImmutableJWKSet<>(new JWKSet(rsaKey));

        encoder = new NimbusJwtEncoder(jwkSource);
        decoder = securityConfig.jwtDecoder(publicKey);
    }

    private String createToken(
            String issuer,
            List<String> audiences,
            Instant issuedAt,
            Instant expiresAt) {

        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(issuer)
                .subject(SUBJECT)
                .audience(audiences)
                .issuedAt(issuedAt)
                .expiresAt(expiresAt)
                .build();

        JwsHeader header = JwsHeader.with(SignatureAlgorithm.RS256)
                .keyId("test-key")
                .build();

        return encoder.encode(
                JwtEncoderParameters.from(header, claims)
        ).getTokenValue();
    }

    @Test
    void shouldAcceptValidSignedTokenWithCorrectIssuerAndAudience() {
        Instant now = Instant.now();

        String token = createToken(
                ISSUER,
                List.of(AUDIENCE),
                now.minusSeconds(30),
                now.plusSeconds(300)
        );

        Jwt decoded = decoder.decode(token);

        assertEquals(SUBJECT, decoded.getSubject());
        assertEquals(ISSUER, decoded.getIssuer().toString());
        assertTrue(decoded.getAudience().contains(AUDIENCE));
    }

    @Test
    void shouldRejectTokenWithInvalidIssuer() {
        Instant now = Instant.now();

        String token = createToken(
                "https://untrusted-issuer.test",
                List.of(AUDIENCE),
                now.minusSeconds(30),
                now.plusSeconds(300)
        );

        assertThrows(JwtException.class, () -> decoder.decode(token));
    }

    @Test
    void shouldRejectTokenWithInvalidAudience() {
        Instant now = Instant.now();

        String token = createToken(
                ISSUER,
                List.of("untrusted-audience"),
                now.minusSeconds(30),
                now.plusSeconds(300)
        );

        assertThrows(JwtException.class, () -> decoder.decode(token));
    }

    @Test
    void shouldRejectExpiredToken() {
        Instant now = Instant.now();

        String token = createToken(
                ISSUER,
                List.of(AUDIENCE),
                now.minusSeconds(600),
                now.minusSeconds(300)
        );

        assertThrows(JwtException.class, () -> decoder.decode(token));
    }

    @Test
    void shouldRejectTokenSignedByDifferentPrivateKey() throws Exception {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        KeyPair differentKeyPair = generator.generateKeyPair();

        RSAKey differentRsaKey = new RSAKey.Builder(
                (RSAPublicKey) differentKeyPair.getPublic()
        ).privateKey(
                (RSAPrivateKey) differentKeyPair.getPrivate()
        ).keyID("different-key").build();

        JWKSource<SecurityContext> differentJwkSource =
                new ImmutableJWKSet<>(new JWKSet(differentRsaKey));

        JwtEncoder differentEncoder =
                new NimbusJwtEncoder(differentJwkSource);

        Instant now = Instant.now();

        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(ISSUER)
                .subject(SUBJECT)
                .audience(List.of(AUDIENCE))
                .issuedAt(now.minusSeconds(30))
                .expiresAt(now.plusSeconds(300))
                .build();

        JwsHeader header = JwsHeader.with(SignatureAlgorithm.RS256)
                .keyId("different-key")
                .build();

        String token = differentEncoder.encode(
                JwtEncoderParameters.from(header, claims)
        ).getTokenValue();

        assertThrows(JwtException.class, () -> decoder.decode(token));
    }

    @Test
    void shouldMapJwtRolesToSpringRoleAuthorities() {
        Instant now = Instant.now();

        Jwt jwt = Jwt.withTokenValue("test-token")
                .header("alg", "RS256")
                .subject(SUBJECT)
                .issuer(ISSUER)
                .audience(List.of(AUDIENCE))
                .issuedAt(now.minusSeconds(30))
                .expiresAt(now.plusSeconds(300))
                .claim("roles", List.of("DRIVER", "ADMIN"))
                .build();

        JwtAuthenticationConverter converter =
                securityConfig.jwtAuthenticationConverter();

        Set<String> authorities = converter.convert(jwt)
                .getAuthorities()
                .stream()
                .map(GrantedAuthority::getAuthority)
                .collect(Collectors.toSet());

        assertEquals(
                Set.of("ROLE_DRIVER", "ROLE_ADMIN"),
                authorities
        );
    }
}
