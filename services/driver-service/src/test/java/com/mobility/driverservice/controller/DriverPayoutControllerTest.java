package com.mobility.driverservice.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.jwt.Jwt;

import com.mobility.driverservice.dto.BankAccountRequest;
import com.mobility.driverservice.dto.BankAccountResponse;
import com.mobility.driverservice.service.DriverPayoutDetailsService;

@ExtendWith(MockitoExtension.class)
class DriverPayoutControllerTest {

    @Mock
    private DriverPayoutDetailsService payoutDetailsService;

    @InjectMocks
    private DriverPayoutController controller;

    private UUID userId;
    private Jwt jwt;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();

        jwt = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .subject(userId.toString())
                .build();
    }

    @Test
    void shouldSavePayoutDetailsForAuthenticatedUser() {
        BankAccountRequest request = new BankAccountRequest();
        request.setMode("bank");

        BankAccountResponse expected = new BankAccountResponse(
                "bank", "Pravallika", "XXXXXX9012",
                "HDFC0001234", "Example Bank", "Main Branch",
                null, false);

        when(payoutDetailsService.savePayoutDetails(userId, request))
                .thenReturn(expected);

        ResponseEntity<BankAccountResponse> response =
                controller.savePayoutDetails(jwt, request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody()).isSameAs(expected);

        verify(payoutDetailsService).savePayoutDetails(userId, request);
    }

    @Test
    void shouldRetrievePayoutDetailsForAuthenticatedUser() {
        BankAccountResponse expected = new BankAccountResponse(
                "upi", null, null, null, null, null,
                "p****@okaxis", false);

        when(payoutDetailsService.getPayoutDetails(userId))
                .thenReturn(expected);

        ResponseEntity<BankAccountResponse> response =
                controller.getPayoutDetails(jwt);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody()).isSameAs(expected);

        verify(payoutDetailsService).getPayoutDetails(userId);
    }
}
