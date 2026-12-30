package com.mobility.vehicleservice.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import com.mobility.vehicleservice.dto.VehicleOwnershipConsentResponse;
import com.mobility.vehicleservice.entity.VehicleOwnershipConsent;
import com.mobility.vehicleservice.enums.OwnershipConsentStatus;
import com.mobility.vehicleservice.mapper.VehicleOwnershipConsentMapper;
import com.mobility.vehicleservice.repository.VehicleOwnershipConsentRepository;
import com.mobility.vehicleservice.repository.VehicleRepository;
import com.mobility.vehicleservice.security.AuthenticatedDriverProvider;

@ExtendWith(MockitoExtension.class)
class VehicleOwnershipConsentServiceTest {

    private static final String HMAC_SECRET =
            "vehicle-consent-test-secret-at-least-32-characters";

    private static final String OWNER_MOBILE = "+919876543210";

    private static final String KNOWN_OTP = "123456";

    @Mock
    private VehicleOwnershipConsentRepository consentRepository;

    @Mock
    private VehicleRepository vehicleRepository;

    @Mock
    private VehicleOwnershipConsentMapper consentMapper;

    @Mock
    private OwnerConsentOtpSender otpSender;

    @Mock
    private AuthenticatedDriverProvider authenticatedDriverProvider;

    @Mock
    private OtpRateLimiter otpRateLimiter;

    private VehicleOwnershipConsentService service;

    private UUID consentId;
    private UUID vehicleId;
    private UUID driverId;
    private VehicleOwnershipConsent consent;

    @BeforeEach
    void setUp() {
        service = new VehicleOwnershipConsentService(
                consentRepository,
                vehicleRepository,
                consentMapper,
                otpSender,
                authenticatedDriverProvider,
                otpRateLimiter,
                HMAC_SECRET,
                6,
                5,
                5
        );

        consentId = UUID.randomUUID();
        vehicleId = UUID.randomUUID();
        driverId = UUID.randomUUID();

        consent = new VehicleOwnershipConsent();

        ReflectionTestUtils.setField(consent, "id", consentId);

        consent.setVehicleId(vehicleId);
        consent.setDriverId(driverId);
        consent.setOwnerMobile(OWNER_MOBILE);
        consent.setConsentStatus(OwnershipConsentStatus.PENDING);
        consent.setOtpAttempts(0);

        org.mockito.Mockito.lenient()
                .when(consentRepository.save(any(VehicleOwnershipConsent.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        org.mockito.Mockito.lenient()
                .when(consentMapper.toResponse(any(VehicleOwnershipConsent.class)))
                .thenReturn(new VehicleOwnershipConsentResponse());

        org.mockito.Mockito.lenient()
                .when(otpRateLimiter.consume(anyString(), anyString(), anyInt()))
                .thenReturn(1);
    }

    @Test
    void sendOtp_shouldGenerateAndStoreSecureOtp() {
        when(consentRepository.findByIdForUpdate(consentId))
                .thenReturn(Optional.of(consent));

        when(authenticatedDriverProvider.requireDriverId())
                .thenReturn(driverId);

        service.sendOtp(consentId);

        ArgumentCaptor<String> otpCaptor =
                ArgumentCaptor.forClass(String.class);

        verify(otpSender).sendOtp(eq(OWNER_MOBILE), otpCaptor.capture());

        String generatedOtp = otpCaptor.getValue();

        assertNotNull(generatedOtp);
        assertTrue(generatedOtp.matches("[0-9]{6}"));

        assertEquals(
                OwnershipConsentStatus.OTP_SENT,
                consent.getConsentStatus()
        );

        assertNotNull(consent.getOtpHash());
        assertEquals(64, consent.getOtpHash().length());
        assertNotEquals(generatedOtp, consent.getOtpHash());

        assertNotNull(consent.getOtpReference());
        assertNotNull(consent.getOtpExpiresAt());
        assertTrue(consent.getOtpExpiresAt().isAfter(OffsetDateTime.now()));

        assertEquals(0, consent.getOtpAttempts());
    }

    @Test
    void verifyOtp_withCorrectOtp_shouldVerifyConsentAndVehicle() {
        prepareOtpSentConsent(KNOWN_OTP);

        when(consentRepository.findByIdForUpdate(consentId))
                .thenReturn(Optional.of(consent));

        when(vehicleRepository.markOwnerConsentVerified(vehicleId))
                .thenReturn(1);

        service.verifyOtp(consentId, KNOWN_OTP);

        assertEquals(
                OwnershipConsentStatus.VERIFIED,
                consent.getConsentStatus()
        );

        assertNotNull(consent.getVerifiedAt());

        assertNull(consent.getOtpHash());
        assertNull(consent.getOtpReference());
        assertNull(consent.getOtpExpiresAt());

        verify(vehicleRepository).markOwnerConsentVerified(vehicleId);
        verify(consentRepository).save(consent);
    }

    @Test
    void verifyOtp_withIncorrectOtp_shouldIncrementAttempts() {
        prepareOtpSentConsent(KNOWN_OTP);

        when(consentRepository.findByIdForUpdate(consentId))
                .thenReturn(Optional.of(consent));

        service.verifyOtp(consentId, "000000");

        assertEquals(1, consent.getOtpAttempts());

        assertEquals(
                OwnershipConsentStatus.OTP_SENT,
                consent.getConsentStatus()
        );

        verify(vehicleRepository, never())
                .markOwnerConsentVerified(any(UUID.class));

        verify(consentRepository).save(consent);
    }

    @Test
    void verifyOtp_withExpiredOtp_shouldExpireConsentAndClearOtp() {
        prepareOtpSentConsent(KNOWN_OTP);

        consent.setOtpExpiresAt(OffsetDateTime.now().minusMinutes(1));

        when(consentRepository.findByIdForUpdate(consentId))
                .thenReturn(Optional.of(consent));

        service.verifyOtp(consentId, KNOWN_OTP);

        assertEquals(
                OwnershipConsentStatus.EXPIRED,
                consent.getConsentStatus()
        );

        assertNull(consent.getOtpHash());
        assertNull(consent.getOtpReference());
        assertNull(consent.getOtpExpiresAt());

        verify(vehicleRepository, never())
                .markOwnerConsentVerified(any(UUID.class));
    }

    @Test
    void verifyOtp_afterMaximumAttempts_shouldExpireConsent() {
        prepareOtpSentConsent(KNOWN_OTP);

        consent.setOtpAttempts(5);

        when(consentRepository.findByIdForUpdate(consentId))
                .thenReturn(Optional.of(consent));

        service.verifyOtp(consentId, KNOWN_OTP);

        assertEquals(
                OwnershipConsentStatus.EXPIRED,
                consent.getConsentStatus()
        );

        assertNull(consent.getOtpHash());
        assertNull(consent.getOtpReference());

        verify(vehicleRepository, never())
                .markOwnerConsentVerified(any(UUID.class));
    }

    @Test
    void verifyOtp_withFifthIncorrectAttempt_shouldExpireConsent() {
        prepareOtpSentConsent(KNOWN_OTP);

        consent.setOtpAttempts(4);

        when(consentRepository.findByIdForUpdate(consentId))
                .thenReturn(Optional.of(consent));

        service.verifyOtp(consentId, "000000");

        assertEquals(5, consent.getOtpAttempts());

        assertEquals(
                OwnershipConsentStatus.EXPIRED,
                consent.getConsentStatus()
        );

        assertNull(consent.getOtpHash());
        assertNull(consent.getOtpReference());
    }

    @Test
    void verifyOtp_withMalformedInput_shouldRejectBeforeRepositoryAccess() {
        assertThrows(
                IllegalArgumentException.class,
                () -> service.verifyOtp(consentId, "1234")
        );

        verifyNoInteractions(consentRepository);
    }

    @Test
    void sendOtp_forAnotherDriversConsent_shouldRejectAccess() {
        UUID anotherDriverId = UUID.randomUUID();

        when(consentRepository.findByIdForUpdate(consentId))
                .thenReturn(Optional.of(consent));

        when(authenticatedDriverProvider.requireDriverId())
                .thenReturn(anotherDriverId);

        assertThrows(
                org.springframework.web.server.ResponseStatusException.class,
                () -> service.sendOtp(consentId)
        );

        verifyNoInteractions(otpSender);
        verify(consentRepository, never()).save(any());
    }

    private void prepareOtpSentConsent(String otp) {
        String otpReference = UUID.randomUUID().toString();

        consent.setConsentStatus(OwnershipConsentStatus.OTP_SENT);
        consent.setOtpReference(otpReference);
        consent.setOtpHash(
                calculateExpectedHash(
                        consentId,
                        OWNER_MOBILE,
                        otp,
                        otpReference
                )
        );
        consent.setOtpExpiresAt(OffsetDateTime.now().plusMinutes(5));
        consent.setOtpAttempts(0);
    }

    private String calculateExpectedHash(
            UUID id,
            String mobile,
            String otp,
            String otpReference) {

        try {
            Mac mac = Mac.getInstance("HmacSHA256");

            mac.init(new SecretKeySpec(
                    HMAC_SECRET.getBytes(StandardCharsets.UTF_8),
                    "HmacSHA256"
            ));

            String payload = "VEHICLE_OWNER_CONSENT:"
                    + id + ":"
                    + mobile + ":"
                    + otpReference + ":"
                    + otp;

            return HexFormat.of().formatHex(
                    mac.doFinal(payload.getBytes(StandardCharsets.UTF_8))
            );

        } catch (Exception exception) {
            throw new IllegalStateException(
                    "Unable to calculate test OTP hash",
                    exception
            );
        }
    }
}
