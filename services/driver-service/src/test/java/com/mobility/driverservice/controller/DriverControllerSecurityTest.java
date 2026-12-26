
package com.mobility.driverservice.controller;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.security.KeyStore;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.mobility.driverservice.config.SecurityConfig;
import com.mobility.driverservice.dto.DriverResponse;
import com.mobility.driverservice.exception.GlobalExceptionHandler;
import com.mobility.driverservice.service.DriverService;

@WebMvcTest(controllers = DriverController.class)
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
class DriverControllerSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private DriverService driverService;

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

    private static final UUID DRIVER_ID =
            UUID.fromString("11111111-1111-1111-1111-111111111111");

    private static final UUID OWNER_ID =
            UUID.fromString("22222222-2222-2222-2222-222222222222");

    private static final UUID OTHER_USER_ID =
            UUID.fromString("33333333-3333-3333-3333-333333333333");

    @Test
    void authenticatedOwnerCanAccessOwnDriverRecord() throws Exception {

        DriverResponse response = new DriverResponse();
        response.setId(DRIVER_ID);
        response.setUserId(OWNER_ID);

        when(driverService.getDriverById(DRIVER_ID, OWNER_ID))
                .thenReturn(response);

        mockMvc.perform(get("/api/v1/drivers/{driverId}", DRIVER_ID)
                .with(jwt()
                        .jwt(token -> token.subject(OWNER_ID.toString()))
                        .authorities(
                                new SimpleGrantedAuthority("ROLE_DRIVER")
                        )))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(DRIVER_ID.toString()))
                .andExpect(jsonPath("$.userId").value(OWNER_ID.toString()));

        verify(driverService).getDriverById(DRIVER_ID, OWNER_ID);
    }

    @Test
    void authenticatedUserCannotAccessAnotherUsersDriverRecord()
            throws Exception {

        when(driverService.getDriverById(DRIVER_ID, OTHER_USER_ID))
                .thenThrow(new AccessDeniedException(
                        "You are not allowed to access this driver profile"
                ));

        mockMvc.perform(get("/api/v1/drivers/{driverId}", DRIVER_ID)
                .with(jwt()
                        .jwt(token -> token.subject(OTHER_USER_ID.toString()))
                        .authorities(
                                new SimpleGrantedAuthority("ROLE_DRIVER")
                        )))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("Forbidden"))
                .andExpect(jsonPath("$.message").value(
                        "You are not allowed to access this driver profile"
                ));

        verify(driverService).getDriverById(DRIVER_ID, OTHER_USER_ID);
    }

    @Test
    void unauthenticatedUserCannotAccessDriverRecord() throws Exception {

        mockMvc.perform(get("/api/v1/drivers/{driverId}", DRIVER_ID))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(driverService);
    }
}
