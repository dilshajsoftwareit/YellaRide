package com.mobility.driverservice.controller;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.security.KeyStore;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.mobility.driverservice.config.SecurityConfig;
import com.mobility.driverservice.dto.AvailabilityResponse;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.enums.AvailabilityStatus;
import com.mobility.driverservice.enums.ConnectivityStatus;
import com.mobility.driverservice.exception.GlobalExceptionHandler;
import com.mobility.driverservice.repository.DriverRepository;
import com.mobility.driverservice.service.DriverAvailabilityService;

@WebMvcTest(controllers = DriverAvailabilityController.class)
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
class DriverAvailabilityControllerSecurityTest {

    private static final String BASE_URL =
            "/api/v1/driver/availability";

    private static final UUID USER_ID =
            UUID.fromString("22222222-2222-2222-2222-222222222222");

    private static final UUID DRIVER_ID =
            UUID.fromString("11111111-1111-1111-1111-111111111111");

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private DriverAvailabilityService availabilityService;

    @MockitoBean
    private DriverRepository driverRepository;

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

    private Driver driver() {
        Driver driver = new Driver();
        driver.setId(DRIVER_ID);
        driver.setUserId(USER_ID);
        return driver;
    }

    private AvailabilityResponse response() {
        AvailabilityResponse response = new AvailabilityResponse();
        response.setDriverId(DRIVER_ID);
        response.setAvailabilityStatus(AvailabilityStatus.AVAILABLE);
        response.setConnectivityStatus(ConnectivityStatus.CONNECTED);
        response.setOnline(true);
        response.setDispatchEligible(true);
        return response;
    }

    private org.springframework.test.web.servlet.request
            .MockHttpServletRequestBuilder driverRequest(
                    org.springframework.test.web.servlet.request
                            .MockHttpServletRequestBuilder request) {

        return request.with(jwt()
                .jwt(token -> token.subject(USER_ID.toString()))
                .authorities(
                        new SimpleGrantedAuthority("ROLE_DRIVER")
                ));
    }

    @Test
    void unauthenticatedUserCannotReadAvailability() throws Exception {
        mockMvc.perform(get(BASE_URL))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(driverRepository, availabilityService);
    }

    @Test
    void unauthenticatedUserCannotUpdateAvailability() throws Exception {
        mockMvc.perform(patch(BASE_URL)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"online\":true}"))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(driverRepository, availabilityService);
    }

    @Test
    void unauthenticatedUserCannotSendHeartbeat() throws Exception {
        mockMvc.perform(post(BASE_URL + "/heartbeat"))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(driverRepository, availabilityService);
    }

    @Test
    void driverApplicantCannotAccessAvailability() throws Exception {
        mockMvc.perform(get(BASE_URL)
                .with(jwt()
                        .jwt(token -> token.subject(USER_ID.toString()))
                        .authorities(new SimpleGrantedAuthority(
                                "ROLE_DRIVER_APPLICANT"))))
                .andExpect(status().isForbidden());

        verifyNoInteractions(driverRepository, availabilityService);
    }

    @Test
    void passengerCannotAccessAvailability() throws Exception {
        mockMvc.perform(get(BASE_URL)
                .with(jwt()
                        .jwt(token -> token.subject(USER_ID.toString()))
                        .authorities(new SimpleGrantedAuthority(
                                "ROLE_PASSENGER"))))
                .andExpect(status().isForbidden());

        verifyNoInteractions(driverRepository, availabilityService);
    }

    @Test
    void adminCannotAccessDriverAvailability() throws Exception {
        mockMvc.perform(get(BASE_URL)
                .with(jwt()
                        .jwt(token -> token.subject(USER_ID.toString()))
                        .authorities(new SimpleGrantedAuthority(
                                "ROLE_ADMIN"))))
                .andExpect(status().isForbidden());

        verifyNoInteractions(driverRepository, availabilityService);
    }

    @Test
    void authenticatedDriverCanUpdateAvailabilityUsingFrontendContract()
            throws Exception {

        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver()));

        when(availabilityService.updateAvailability(
                org.mockito.ArgumentMatchers.eq(DRIVER_ID),
                org.mockito.ArgumentMatchers.any()))
                .thenReturn(response());

        mockMvc.perform(driverRequest(patch(BASE_URL))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"online\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isOnline").value(true))
                .andExpect(jsonPath("$.availabilityStatus")
                        .value("AVAILABLE"));

        verify(driverRepository).findByUserId(USER_ID);
        verify(availabilityService).updateAvailability(
                org.mockito.ArgumentMatchers.eq(DRIVER_ID),
                org.mockito.ArgumentMatchers.any());
    }

    @Test
    void authenticatedDriverCanReadOwnAvailability() throws Exception {
        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver()));

        when(availabilityService.getAvailability(DRIVER_ID))
                .thenReturn(response());

        mockMvc.perform(driverRequest(get(BASE_URL)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.driverId")
                        .value(DRIVER_ID.toString()))
                .andExpect(jsonPath("$.isOnline").value(true));

        verify(driverRepository).findByUserId(USER_ID);
        verify(availabilityService).getAvailability(DRIVER_ID);
    }

    @Test
    void authenticatedDriverCanSendHeartbeat() throws Exception {
        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver()));

        when(availabilityService.recordHeartbeat(DRIVER_ID))
                .thenReturn(response());

        mockMvc.perform(driverRequest(post(BASE_URL + "/heartbeat")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.driverId")
                        .value(DRIVER_ID.toString()));

        verify(driverRepository).findByUserId(USER_ID);
        verify(availabilityService).recordHeartbeat(DRIVER_ID);
    }
}
