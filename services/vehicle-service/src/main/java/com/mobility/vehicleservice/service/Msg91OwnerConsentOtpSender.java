package com.mobility.vehicleservice.service;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Profile;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.util.UriComponentsBuilder;

import com.mobility.vehicleservice.config.Msg91Config;

@Component
@Profile("!dev")
public class Msg91OwnerConsentOtpSender implements OwnerConsentOtpSender {

    private static final Logger log =
            LoggerFactory.getLogger(Msg91OwnerConsentOtpSender.class);

    private final RestClient restClient;
    private final Msg91Config config;

    public Msg91OwnerConsentOtpSender(Msg91Config config) {
        this.config = config;
        validateConfiguration();

        HttpClient httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(config.getConnectTimeoutSeconds()))
                .build();

        JdkClientHttpRequestFactory requestFactory =
                new JdkClientHttpRequestFactory(httpClient);

        requestFactory.setReadTimeout(
                Duration.ofSeconds(config.getReadTimeoutSeconds()));

        this.restClient = RestClient.builder()
                .baseUrl(config.getBaseUrl())
                .requestFactory(requestFactory)
                .build();
    }

    @Override
    public void sendOtp(String mobileNumber, String otp) {

        String normalizedMobile = normalizeMobileNumber(mobileNumber);

        if (otp == null || !otp.matches("[0-9]{6}")) {
            throw new IllegalArgumentException(
                    "A valid six-digit OTP is required");
        }

        String uri = UriComponentsBuilder
                .fromPath("/api/v5/otp")
                .queryParam("template_id", config.getTemplateId())
                .queryParam("mobile", "91" + normalizedMobile)
                .queryParam("otp", otp)
                .queryParam("otp_length", config.getOtpLength())
                .queryParam("otp_expiry", config.getOtpExpiryMinutes())
                .queryParam("realTimeResponse", 1)
                .build()
                .encode()
                .toUriString();

        try {
            Map<?, ?> response = restClient.post()
                    .uri(uri)
                    .header("authkey", config.getAuthKey())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of())
                    .retrieve()
                    .body(Map.class);

            if (response == null
                    || !"success".equalsIgnoreCase(
                            String.valueOf(response.get("type")))) {
                log.error("MSG91 rejected OTP request for mobile ending {}",
                        normalizedMobile.substring(6));

                throw new IllegalStateException(
                        "MSG91 could not accept the OTP delivery request");
            }

            log.info("MSG91 accepted ownership OTP request for mobile ending {}",
                    normalizedMobile.substring(6));

        } catch (RestClientResponseException exception) {
            log.error("MSG91 returned HTTP status {} for mobile ending {}",
                    exception.getStatusCode().value(),
                    normalizedMobile.substring(6));

            throw new IllegalStateException(
                    "OTP provider rejected the delivery request", exception);

        } catch (ResourceAccessException exception) {
            log.error("MSG91 connection or read timeout for mobile ending {}",
                    normalizedMobile.substring(6));

            throw new IllegalStateException(
                    "OTP provider did not respond in time", exception);

        } catch (RestClientException exception) {
            log.error("MSG91 communication error for mobile ending {}",
                    normalizedMobile.substring(6));

            throw new IllegalStateException(
                    "Unable to communicate with OTP provider", exception);
        }
    }

    private String normalizeMobileNumber(String mobileNumber) {

        if (mobileNumber == null || mobileNumber.isBlank()) {
            throw new IllegalArgumentException(
                    "Owner mobile number is required");
        }

        String normalized = mobileNumber.trim()
                .replaceAll("[\\s-]", "");

        if (normalized.startsWith("+91")) {
            normalized = normalized.substring(3);
        } else if (normalized.startsWith("91")
                && normalized.length() == 12) {
            normalized = normalized.substring(2);
        }

        if (!normalized.matches("[6-9][0-9]{9}")) {
            throw new IllegalArgumentException(
                    "A valid Indian mobile number is required");
        }

        return normalized;
    }

    private void validateConfiguration() {

        if (config.getBaseUrl() == null || config.getBaseUrl().isBlank()
                || config.getAuthKey() == null || config.getAuthKey().isBlank()
                || config.getTemplateId() == null || config.getTemplateId().isBlank()) {
            throw new IllegalStateException(
                    "MSG91 configuration is incomplete");
        }

        if (config.getOtpLength() != 6
                || config.getOtpExpiryMinutes() < 1
                || config.getConnectTimeoutSeconds() < 1
                || config.getReadTimeoutSeconds() < 1) {
            throw new IllegalStateException(
                    "Invalid MSG91 configuration");
        }
    }
}
