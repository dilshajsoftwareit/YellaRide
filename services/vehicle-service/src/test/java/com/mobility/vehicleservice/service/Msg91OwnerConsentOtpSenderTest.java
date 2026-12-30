package com.mobility.vehicleservice.service;

import static org.junit.jupiter.api.Assertions.*;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.util.concurrent.atomic.AtomicReference;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

import com.mobility.vehicleservice.config.Msg91Config;

@ExtendWith(OutputCaptureExtension.class)
class Msg91OwnerConsentOtpSenderTest {

    private static final String TEST_MOBILE = "9876543210";
    private static final String TEST_OTP = "123456";
    private static final String TEST_AUTH_KEY = "test-auth-key";

    private HttpServer server;

    private final AtomicReference<String> capturedPath =
            new AtomicReference<>();

    private final AtomicReference<String> capturedQuery =
            new AtomicReference<>();

    private final AtomicReference<String> capturedAuthKey =
            new AtomicReference<>();

    private void startServer(int status, String response, long delayMillis)
            throws IOException {

        server = HttpServer.create(
                new InetSocketAddress("127.0.0.1", 0), 0);

        server.createContext("/", exchange -> {
            capturedPath.set(exchange.getRequestURI().getPath());
            capturedQuery.set(exchange.getRequestURI().getRawQuery());
            capturedAuthKey.set(
                    exchange.getRequestHeaders().getFirst("authkey"));

            try {
                if (delayMillis > 0) {
                    Thread.sleep(delayMillis);
                }

                byte[] body = response.getBytes(
                        java.nio.charset.StandardCharsets.UTF_8);

                exchange.getResponseHeaders().set(
                        "Content-Type", "application/json");

                exchange.sendResponseHeaders(status, body.length);

                try (OutputStream output = exchange.getResponseBody()) {
                    output.write(body);
                }

            } catch (InterruptedException exception) {
                Thread.currentThread().interrupt();
            } catch (IOException ignored) {
                // Expected if the client times out and closes the connection.
            } finally {
                exchange.close();
            }
        });

        server.start();
    }

    private Msg91OwnerConsentOtpSender createSender(
            int connectTimeoutSeconds,
            int readTimeoutSeconds) {

        Msg91Config config = new Msg91Config();

        config.setBaseUrl(
                "http://127.0.0.1:" + server.getAddress().getPort());

        config.setAuthKey(TEST_AUTH_KEY);
        config.setTemplateId("test-template");
        config.setOtpExpiryMinutes(5);
        config.setOtpLength(6);
        config.setConnectTimeoutSeconds(connectTimeoutSeconds);
        config.setReadTimeoutSeconds(readTimeoutSeconds);

        return new Msg91OwnerConsentOtpSender(config);
    }

    private void assertSensitiveDataNotLogged(CapturedOutput output) {

        String logs = output.getAll();

        assertFalse(
                logs.contains(TEST_OTP),
                "OTP must never appear in application logs");

        assertFalse(
                logs.contains(TEST_AUTH_KEY),
                "MSG91 auth key must never appear in application logs");

        assertFalse(
                logs.contains(TEST_MOBILE),
                "Complete mobile number must never appear in application logs");
    }

    @AfterEach
    void stopServer() {
        if (server != null) {
            server.stop(0);
        }
    }

    @Test
    void shouldSendOtpSuccessfully(CapturedOutput output) throws Exception {

        startServer(
                200,
                "{\"type\":\"success\",\"message\":\"OTP sent\"}",
                0);

        Msg91OwnerConsentOtpSender sender = createSender(3, 8);

        assertDoesNotThrow(
                () -> sender.sendOtp(TEST_MOBILE, TEST_OTP));

        assertEquals("/api/v5/otp", capturedPath.get());
        assertEquals(TEST_AUTH_KEY, capturedAuthKey.get());

        String query = capturedQuery.get();

        assertNotNull(query);
        assertTrue(query.contains("template_id=test-template"));
        assertTrue(query.contains("mobile=919876543210"));
        assertTrue(query.contains("otp=" + TEST_OTP));
        assertTrue(query.contains("otp_length=6"));
        assertTrue(query.contains("otp_expiry=5"));
        assertTrue(query.contains("realTimeResponse=1"));

        assertSensitiveDataNotLogged(output);
    }

    @Test
    void shouldRejectOtpWhenProviderReturnsError(
            CapturedOutput output) throws Exception {

        startServer(
                200,
                "{\"type\":\"error\",\"message\":\"Rejected\"}",
                0);

        Msg91OwnerConsentOtpSender sender = createSender(3, 8);

        IllegalStateException exception = assertThrows(
                IllegalStateException.class,
                () -> sender.sendOtp(TEST_MOBILE, TEST_OTP));

        assertEquals(
                "MSG91 could not accept the OTP delivery request",
                exception.getMessage());

        assertSensitiveDataNotLogged(output);
    }

    @Test
    void shouldHandleHttpErrorFromProvider(
            CapturedOutput output) throws Exception {

        startServer(
                500,
                "{\"type\":\"error\",\"message\":\"Server error\"}",
                0);

        Msg91OwnerConsentOtpSender sender = createSender(3, 8);

        IllegalStateException exception = assertThrows(
                IllegalStateException.class,
                () -> sender.sendOtp(TEST_MOBILE, TEST_OTP));

        assertEquals(
                "OTP provider rejected the delivery request",
                exception.getMessage());

        assertSensitiveDataNotLogged(output);
    }

    @Test
    void shouldRejectInvalidMobileNumberBeforeSending() throws Exception {

        startServer(
                200,
                "{\"type\":\"success\"}",
                0);

        Msg91OwnerConsentOtpSender sender = createSender(3, 8);

        assertThrows(
                IllegalArgumentException.class,
                () -> sender.sendOtp("12345", TEST_OTP));

        assertNull(capturedPath.get());
    }

    @Test
    void shouldRejectInvalidOtpBeforeSending() throws Exception {

        startServer(
                200,
                "{\"type\":\"success\"}",
                0);

        Msg91OwnerConsentOtpSender sender = createSender(3, 8);

        assertThrows(
                IllegalArgumentException.class,
                () -> sender.sendOtp(TEST_MOBILE, "123"));

        assertNull(capturedPath.get());
    }

    @Test
    void shouldHandleProviderReadTimeout(
            CapturedOutput output) throws Exception {

        startServer(
                200,
                "{\"type\":\"success\",\"message\":\"OTP sent\"}",
                2500);

        Msg91OwnerConsentOtpSender sender = createSender(3, 1);

        IllegalStateException exception = assertThrows(
                IllegalStateException.class,
                () -> sender.sendOtp(TEST_MOBILE, TEST_OTP));

        assertEquals(
                "OTP provider did not respond in time",
                exception.getMessage());

        assertSensitiveDataNotLogged(output);
    }
}
