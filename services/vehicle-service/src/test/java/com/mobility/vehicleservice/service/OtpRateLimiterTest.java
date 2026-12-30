package com.mobility.vehicleservice.service;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("dev")
class OtpRateLimiterTest {

    @Autowired
    private OtpRateLimiter rateLimiter;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void shouldCountOtpSendRequests() {
        String mobile = "+91" + UUID.randomUUID()
                .toString().replace("-", "").substring(0, 10);

        try {
            for (int i = 1; i <= 4; i++) {
                assertEquals(i, rateLimiter.consume("SEND", mobile, 3600));
            }
        } finally {
            deleteRateLimitRecord(mobile, "SEND");
        }
    }

    @Test
    void shouldCountOtpVerificationRequests() {
        String mobile = "+91" + UUID.randomUUID()
                .toString().replace("-", "").substring(0, 10);

        try {
            for (int i = 1; i <= 11; i++) {
                assertEquals(i, rateLimiter.consume("VERIFY", mobile, 900));
            }
        } finally {
            deleteRateLimitRecord(mobile, "VERIFY");
        }
    }

    private void deleteRateLimitRecord(String mobile, String operation) {
        jdbcTemplate.update(
            "DELETE FROM otp_rate_limits WHERE rate_key = ? AND operation = ?",
            createRateKeyForTest(mobile),
            operation
        );
    }

    private String createRateKeyForTest(String mobile) {
        try {
            javax.crypto.Mac mac =
                    javax.crypto.Mac.getInstance("HmacSHA256");

            String secret = System.getenv("VEHICLE_OTP_HMAC_SECRET");

            if (secret == null || secret.isBlank()) {
                throw new IllegalStateException(
                        "VEHICLE_OTP_HMAC_SECRET is missing");
            }

            mac.init(new javax.crypto.spec.SecretKeySpec(
                    secret.getBytes(java.nio.charset.StandardCharsets.UTF_8),
                    "HmacSHA256"));

            return java.util.HexFormat.of().formatHex(
                    mac.doFinal(mobile.getBytes(
                            java.nio.charset.StandardCharsets.UTF_8)));
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
    }
}
