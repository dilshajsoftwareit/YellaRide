
package com.mobility.driverservice.controller;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.security.KeyStore;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.time.OffsetDateTime;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.mobility.driverservice.config.SecurityConfig;
import com.mobility.driverservice.dto.DriverSelfieResponse;
import com.mobility.driverservice.exception.GlobalExceptionHandler;
import com.mobility.driverservice.service.DriverSelfieService;

@WebMvcTest(controllers = DriverSelfieController.class)
@Import({
        SecurityConfig.class,
        GlobalExceptionHandler.class
})
@TestPropertySource(properties = {
        "security.jwt.keystore-location=classpath:test-keystore.p12",
        "security.jwt.keystore-password=test-password",
        "security.jwt.key-alias=test-key",
        "security.jwt.issuer=https://yellaride.test",
        "security.jwt.audience=yellaride-test"
})
class DriverSelfieControllerSecurityTest {

    private static final UUID USER_ID =
            UUID.fromString("11111111-1111-1111-1111-111111111111");

    private static final UUID FORGED_USER_ID =
            UUID.fromString("22222222-2222-2222-2222-222222222222");

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private DriverSelfieService selfieService;

    @MockitoBean
    private KeyStore keyStore;

    @MockitoBean
    private RSAPrivateKey jwtPrivateKey;

    @MockitoBean
    private RSAPublicKey jwtPublicKey;

    @MockitoBean
    private JwtEncoder jwtEncoder;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    private MockMultipartFile validSelfie() {
        return new MockMultipartFile(
                "selfie",
                "selfie.jpg",
                MediaType.IMAGE_JPEG_VALUE,
                new byte[]{1, 2, 3, 4}
        );
    }

    private DriverSelfieResponse selfieResponse() {
        return new DriverSelfieResponse(
                "/api/v1/driver/selfie",
                OffsetDateTime.now()
        );
    }

    private DriverSelfieService.SelfieFile selfieFile() {
        return new DriverSelfieService.SelfieFile(
                new byte[]{10, 20, 30, 40},
                MediaType.IMAGE_JPEG_VALUE
        );
    }

    @Test
    void applicantCanUploadOwnSelfie() throws Exception {

        when(selfieService.uploadSelfie(
                org.mockito.ArgumentMatchers.eq(USER_ID),
                org.mockito.ArgumentMatchers.any()
        )).thenReturn(selfieResponse());

        mockMvc.perform(
                multipart("/api/v1/driver/selfie")
                        .file(validSelfie())
                        .with(jwt()
                                .jwt(token -> token.subject(USER_ID.toString()))
                                .authorities(
                                        new SimpleGrantedAuthority(
                                                "ROLE_DRIVER_APPLICANT"
                                        )
                                )
                        )
        )
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.selfieUri")
                        .value("/api/v1/driver/selfie"));

        verify(selfieService).uploadSelfie(
                org.mockito.ArgumentMatchers.eq(USER_ID),
                org.mockito.ArgumentMatchers.any()
        );
    }

    @Test
    void activeDriverCanUploadOwnSelfie() throws Exception {

        when(selfieService.uploadSelfie(
                org.mockito.ArgumentMatchers.eq(USER_ID),
                org.mockito.ArgumentMatchers.any()
        )).thenReturn(selfieResponse());

        mockMvc.perform(
                multipart("/api/v1/driver/selfie")
                        .file(validSelfie())
                        .with(jwt()
                                .jwt(token -> token.subject(USER_ID.toString()))
                                .authorities(
                                        new SimpleGrantedAuthority("ROLE_DRIVER")
                                )
                        )
        )
                .andExpect(status().isOk());

        verify(selfieService).uploadSelfie(
                org.mockito.ArgumentMatchers.eq(USER_ID),
                org.mockito.ArgumentMatchers.any()
        );
    }

    @Test
    void applicantCanRetrieveOwnSelfie() throws Exception {

        when(selfieService.getSelfieFile(USER_ID))
                .thenReturn(selfieFile());

        mockMvc.perform(
                get("/api/v1/driver/selfie")
                        .with(jwt()
                                .jwt(token -> token.subject(USER_ID.toString()))
                                .authorities(
                                        new SimpleGrantedAuthority(
                                                "ROLE_DRIVER_APPLICANT"
                                        )
                                )
                        )
        )
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.IMAGE_JPEG))
                .andExpect(content().bytes(new byte[]{10, 20, 30, 40}));

        verify(selfieService).getSelfieFile(USER_ID);
    }

    @Test
    void activeDriverCanRetrieveOwnSelfie() throws Exception {

        when(selfieService.getSelfieFile(USER_ID))
                .thenReturn(selfieFile());

        mockMvc.perform(
                get("/api/v1/driver/selfie")
                        .with(jwt()
                                .jwt(token -> token.subject(USER_ID.toString()))
                                .authorities(
                                        new SimpleGrantedAuthority("ROLE_DRIVER")
                                )
                        )
        )
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.IMAGE_JPEG));

        verify(selfieService).getSelfieFile(USER_ID);
    }

    @Test
    void forgedUserIdHeaderCannotOverrideJwtIdentity() throws Exception {

        when(selfieService.getSelfieFile(USER_ID))
                .thenReturn(selfieFile());

        mockMvc.perform(
                get("/api/v1/driver/selfie")
                        .header("X-User-Id", FORGED_USER_ID.toString())
                        .with(jwt()
                                .jwt(token -> token.subject(USER_ID.toString()))
                                .authorities(
                                        new SimpleGrantedAuthority("ROLE_DRIVER")
                                )
                        )
        )
                .andExpect(status().isOk());

        verify(selfieService).getSelfieFile(USER_ID);
    }

    @Test
    void unauthenticatedUserCannotRetrieveSelfie() throws Exception {

        mockMvc.perform(
                get("/api/v1/driver/selfie")
        )
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(selfieService);
    }

    @Test
    void unauthenticatedUserCannotUploadSelfie() throws Exception {

        mockMvc.perform(
                multipart("/api/v1/driver/selfie")
                        .file(validSelfie())
        )
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(selfieService);
    }

    @Test
    void passengerCannotRetrieveSelfie() throws Exception {

        mockMvc.perform(
                get("/api/v1/driver/selfie")
                        .with(jwt()
                                .jwt(token -> token.subject(USER_ID.toString()))
                                .authorities(
                                        new SimpleGrantedAuthority(
                                                "ROLE_PASSENGER"
                                        )
                                )
                        )
        )
                .andExpect(status().isForbidden());

        verifyNoInteractions(selfieService);
    }

    @Test
    void passengerCannotUploadSelfie() throws Exception {

        mockMvc.perform(
                multipart("/api/v1/driver/selfie")
                        .file(validSelfie())
                        .with(jwt()
                                .jwt(token -> token.subject(USER_ID.toString()))
                                .authorities(
                                        new SimpleGrantedAuthority("ROLE_PASSENGER")
                                )
                        )
        )
                .andExpect(status().isForbidden());

        verifyNoInteractions(selfieService);
    }
}
