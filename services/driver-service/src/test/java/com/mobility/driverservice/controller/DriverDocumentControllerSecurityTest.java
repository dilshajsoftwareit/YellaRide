
package com.mobility.driverservice.controller;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.security.KeyStore;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.mobility.driverservice.config.SecurityConfig;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.exception.GlobalExceptionHandler;
import com.mobility.driverservice.mapper.DriverDocumentMapper;
import com.mobility.driverservice.repository.DriverRepository;
import com.mobility.driverservice.service.DriverDocumentService;

@WebMvcTest(controllers = DriverDocumentController.class)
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
class DriverDocumentControllerSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private DriverDocumentService documentService;

    @MockitoBean
    private DriverRepository driverRepository;

    @MockitoBean
    private DriverDocumentMapper documentMapper;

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

    private static final UUID USER_ID =
            UUID.fromString("22222222-2222-2222-2222-222222222222");

    private static final UUID DRIVER_ID =
            UUID.fromString("11111111-1111-1111-1111-111111111111");

    @Test
    void driverApplicantCanAccessOwnDocuments() throws Exception {

        Driver driver = new Driver();
        driver.setId(DRIVER_ID);
        driver.setUserId(USER_ID);

        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver));

        when(documentService.getDocuments(DRIVER_ID))
                .thenReturn(List.of());

        mockMvc.perform(get("/api/v1/driver/documents")
                .with(jwt()
                        .jwt(token -> token.subject(USER_ID.toString()))
                        .authorities(
                                new SimpleGrantedAuthority(
                                        "ROLE_DRIVER_APPLICANT"
                                )
                        )))
                .andExpect(status().isOk());

        verify(driverRepository).findByUserId(USER_ID);
        verify(documentService).getDocuments(DRIVER_ID);
    }

    @Test
    void activeDriverCanAccessOwnDocuments() throws Exception {

        Driver driver = new Driver();
        driver.setId(DRIVER_ID);
        driver.setUserId(USER_ID);

        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver));

        when(documentService.getDocuments(DRIVER_ID))
                .thenReturn(List.of());

        mockMvc.perform(get("/api/v1/driver/documents")
                .with(jwt()
                        .jwt(token -> token.subject(USER_ID.toString()))
                        .authorities(
                                new SimpleGrantedAuthority("ROLE_DRIVER")
                        )))
                .andExpect(status().isOk());

        verify(driverRepository).findByUserId(USER_ID);
        verify(documentService).getDocuments(DRIVER_ID);
    }

    @Test
    void forgedUserIdHeaderDoesNotOverrideJwtSubject()
            throws Exception {

        Driver driver = new Driver();
        driver.setId(DRIVER_ID);
        driver.setUserId(USER_ID);

        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver));

        when(documentService.getDocuments(DRIVER_ID))
                .thenReturn(List.of());

        mockMvc.perform(get("/api/v1/driver/documents")
                .header(
                        "X-User-Id",
                        "33333333-3333-3333-3333-333333333333"
                )
                .with(jwt()
                        .jwt(token -> token.subject(USER_ID.toString()))
                        .authorities(
                                new SimpleGrantedAuthority(
                                        "ROLE_DRIVER_APPLICANT"
                                )
                        )))
                .andExpect(status().isOk());

        verify(driverRepository).findByUserId(USER_ID);
        verify(documentService).getDocuments(DRIVER_ID);
    }

    @Test
    void unauthenticatedUserCannotAccessDocuments()
            throws Exception {

        mockMvc.perform(get("/api/v1/driver/documents"))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(
                documentService,
                driverRepository,
                documentMapper
        );
    }

    @Test
    void passengerCannotAccessDriverDocuments()
            throws Exception {

        mockMvc.perform(get("/api/v1/driver/documents")
                .with(jwt()
                        .jwt(token -> token.subject(USER_ID.toString()))
                        .authorities(
                                new SimpleGrantedAuthority("ROLE_PASSENGER")
                        )))
                .andExpect(status().isForbidden());

        verifyNoInteractions(
                documentService,
                driverRepository,
                documentMapper
        );
    }
}
