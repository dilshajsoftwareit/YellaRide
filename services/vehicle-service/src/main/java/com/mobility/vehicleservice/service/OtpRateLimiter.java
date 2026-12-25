package com.mobility.vehicleservice.service;

import java.nio.charset.StandardCharsets;
import java.util.HexFormat;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OtpRateLimiter {

    private final JdbcTemplate jdbcTemplate;
    private final String hmacSecret;

    public OtpRateLimiter(
            JdbcTemplate jdbcTemplate,
            @Value("${vehicleservice.otp.hmac-secret}") String hmacSecret) {
        this.jdbcTemplate = jdbcTemplate;
        this.hmacSecret = hmacSecret;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public int consume(String operation, String mobile, int windowSeconds) {

        if (!"SEND".equals(operation) && !"VERIFY".equals(operation)) {
            throw new IllegalArgumentException("Unsupported OTP operation");
        }

        if (mobile == null || mobile.isBlank() || windowSeconds <= 0) {
            throw new IllegalArgumentException("Invalid rate-limit input");
        }

        String key = createRateKey(mobile);

        Integer count = jdbcTemplate.queryForObject(
            """
            INSERT INTO otp_rate_limits
                (rate_key, operation, window_started_at, request_count)
            VALUES (?, ?, clock_timestamp(), 1)
            ON CONFLICT (rate_key, operation)
            DO UPDATE SET
                request_count = CASE
                    WHEN otp_rate_limits.window_started_at
                         <= clock_timestamp() - (? * INTERVAL '1 second')
                    THEN 1
                    ELSE otp_rate_limits.request_count + 1
                END,
                window_started_at = CASE
                    WHEN otp_rate_limits.window_started_at
                         <= clock_timestamp() - (? * INTERVAL '1 second')
                    THEN clock_timestamp()
                    ELSE otp_rate_limits.window_started_at
                END
            RETURNING request_count
            """,
            Integer.class,
            key,
            operation,
            windowSeconds,
            windowSeconds
        );

        return count == null ? 1 : count;
    }

    private String createRateKey(String mobile) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(
                hmacSecret.getBytes(StandardCharsets.UTF_8),
                "HmacSHA256"
            ));

            byte[] digest = mac.doFinal(
                mobile.getBytes(StandardCharsets.UTF_8)
            );

            return HexFormat.of().formatHex(digest);
        } catch (Exception ex) {
            throw new IllegalStateException(
                "Unable to calculate OTP rate-limit key", ex
            );
        }
    }
}
