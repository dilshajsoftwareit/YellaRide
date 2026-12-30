
package com.mobility.vehicleservice.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.OffsetDateTime;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mobility.vehicleservice.dto.VehicleOwnershipConsentRequest;
import com.mobility.vehicleservice.dto.VehicleOwnershipConsentResponse;
import com.mobility.vehicleservice.entity.Vehicle;
import com.mobility.vehicleservice.entity.VehicleOwnershipConsent;
import com.mobility.vehicleservice.enums.OwnershipConsentStatus;
import com.mobility.vehicleservice.enums.OwnershipType;
import com.mobility.vehicleservice.exception.ResourceNotFoundException;
import com.mobility.vehicleservice.mapper.VehicleOwnershipConsentMapper;
import com.mobility.vehicleservice.repository.VehicleOwnershipConsentRepository;
import com.mobility.vehicleservice.repository.VehicleRepository;
import com.mobility.vehicleservice.security.AuthenticatedDriverProvider;

@Service
@Transactional
public class VehicleOwnershipConsentService {

    private static final int DEFAULT_OTP_LENGTH = 6;
    private static final int DEFAULT_OTP_EXPIRY_MINUTES = 5;
    private static final int DEFAULT_MAX_OTP_ATTEMPTS = 5;

    private static final List<OwnershipConsentStatus> ACTIVE_STATUSES =
            List.of(
                    OwnershipConsentStatus.PENDING,
                    OwnershipConsentStatus.OTP_SENT
            );

    private final VehicleOwnershipConsentRepository consentRepository;
    private final VehicleRepository vehicleRepository;
    private final VehicleOwnershipConsentMapper consentMapper;
    private final OwnerConsentOtpSender otpSender;
    private final AuthenticatedDriverProvider authenticatedDriverProvider;
    private final OtpRateLimiter otpRateLimiter;

    private final String otpHmacSecret;
    private final int otpLength;
    private final int otpExpiryMinutes;
    private final int maxOtpAttempts;

    private final SecureRandom secureRandom = new SecureRandom();

    public VehicleOwnershipConsentService(
            VehicleOwnershipConsentRepository consentRepository,
            VehicleRepository vehicleRepository,
            VehicleOwnershipConsentMapper consentMapper,
            OwnerConsentOtpSender otpSender,
            AuthenticatedDriverProvider authenticatedDriverProvider,
            OtpRateLimiter otpRateLimiter,
            @Value("${vehicleservice.otp.hmac-secret}") String otpHmacSecret,
            @Value("${vehicleservice.otp.length:6}") int otpLength,
            @Value("${vehicleservice.otp.expiry-minutes:5}") int otpExpiryMinutes,
            @Value("${vehicleservice.otp.max-attempts:5}") int maxOtpAttempts) {

        this.consentRepository = consentRepository;
        this.vehicleRepository = vehicleRepository;
        this.consentMapper = consentMapper;
        this.otpSender = otpSender;
        this.authenticatedDriverProvider = authenticatedDriverProvider;
        this.otpRateLimiter = otpRateLimiter;
        this.otpHmacSecret = otpHmacSecret;
        this.otpLength = otpLength;
        this.otpExpiryMinutes = otpExpiryMinutes;
        this.maxOtpAttempts = maxOtpAttempts;

        validateConfiguration();
    }

    // =========================================================
    // CREATE CONSENT REQUEST
    // =========================================================

    public VehicleOwnershipConsentResponse createConsentRequest(
            VehicleOwnershipConsentRequest request) {

        if (request == null) {
            throw new IllegalArgumentException(
                    "Consent request is required");
        }

        if (request.getVehicleId() == null) {
            throw new IllegalArgumentException(
                    "Vehicle ID is required");
        }

        UUID authenticatedDriverId =
                authenticatedDriverProvider.requireDriverId();

        String requestedOwnerMobile =
                normalizeMobileNumber(request.getOwnerMobile());

        /*
         * Lock the vehicle row so concurrent consent requests for
         * the same vehicle are serialized.
         */
        Vehicle vehicle = vehicleRepository.findByIdForUpdate(
                request.getVehicleId()
        ).orElseThrow(() -> new ResourceNotFoundException(
                "Vehicle not found: " + request.getVehicleId()));

        if (vehicle.getDriverId() == null
                || !vehicle.getDriverId().equals(authenticatedDriverId)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.FORBIDDEN,
                    "You are not authorized to create consent for this vehicle."
            );
        }

        if (vehicle.getOwnership() != OwnershipType.BORROWED) {
            throw new IllegalArgumentException(
                    "Ownership consent is required only for borrowed vehicles");
        }

        String registeredOwnerMobile =
                normalizeMobileNumber(vehicle.getOwnerMobile());

        if (!registeredOwnerMobile.equals(requestedOwnerMobile)) {
            throw new IllegalArgumentException(
                    "Owner mobile number must match the number registered with the vehicle");
        }

        boolean activeConsentExists =
                consentRepository.existsByVehicleIdAndConsentStatusIn(
                        request.getVehicleId(),
                        ACTIVE_STATUSES
                );

        if (activeConsentExists) {
            throw new IllegalStateException(
                    "An active ownership consent request already exists");
        }

        VehicleOwnershipConsent consent =
                consentMapper.toEntity(request, authenticatedDriverId);

        consent.setOwnerMobile(requestedOwnerMobile);
        consent.setConsentStatus(OwnershipConsentStatus.PENDING);
        consent.setOtpAttempts(0);
        consent.setOtpHash(null);
        consent.setOtpReference(null);
        consent.setOtpExpiresAt(null);
        consent.setVerifiedAt(null);
        consent.setRejectionReason(null);

        VehicleOwnershipConsent savedConsent =
                consentRepository.save(consent);

        return consentMapper.toResponse(savedConsent);
    }

    // =========================================================
    // SEND OTP
    // =========================================================

    public VehicleOwnershipConsentResponse sendOtp(UUID consentId) {

        VehicleOwnershipConsent consent =
                getConsentForUpdate(consentId);

        UUID authenticatedDriverId =
                authenticatedDriverProvider.requireDriverId();

        if (consent.getDriverId() == null
                || !consent.getDriverId().equals(authenticatedDriverId)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.FORBIDDEN,
                    "You are not authorized to send an OTP for this consent."
            );
        }

        if (consent.getConsentStatus()
                != OwnershipConsentStatus.PENDING) {
            throw new IllegalStateException(
                    "OTP can only be sent for a pending consent request");
        }

        if (otpRateLimiter.consume(
                "SEND", consent.getOwnerMobile(), 3600) > 3) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.TOO_MANY_REQUESTS,
                    "OTP send limit reached. Try again later.");
        }

        String otp = generateOtp();

        String otpReference = UUID.randomUUID().toString();
        consent.setOtpReference(otpReference);
        consent.setOtpHash(hashOtp(
                consent.getId(),
                consent.getOwnerMobile(),
                otp,
                otpReference));
        consent.setOtpExpiresAt(
                OffsetDateTime.now().plusMinutes(otpExpiryMinutes));
        consent.setOtpAttempts(0);

        /*
         * SMS delivery is an external operation and cannot be rolled
         * back together with the database transaction.
         *
         * A transactional outbox is recommended for reliable
         * production delivery and retry handling.
         */
        otpSender.sendOtp(consent.getOwnerMobile(), otp);

        consent.setConsentStatus(OwnershipConsentStatus.OTP_SENT);

        VehicleOwnershipConsent savedConsent =
                consentRepository.save(consent);

        return consentMapper.toResponse(savedConsent);
    }

    // =========================================================
    // VERIFY OTP
    // =========================================================

    public VehicleOwnershipConsentResponse verifyOtp(
            UUID consentId,
            String submittedOtp) {

        if (submittedOtp == null
                || !submittedOtp.matches(
                        "[0-9]{" + otpLength + "}")) {
            throw new IllegalArgumentException(
                    "Enter a valid " + otpLength + "-digit OTP");
        }

        VehicleOwnershipConsent consent =
                getConsentForUpdate(consentId);

        if (otpRateLimiter.consume(
                "VERIFY", consent.getOwnerMobile(), 900) > 10) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.TOO_MANY_REQUESTS,
                    "OTP verification limit reached. Try again later.");
        }

        if (consent.getConsentStatus()
                != OwnershipConsentStatus.OTP_SENT) {
            throw new IllegalStateException(
                    "This consent request is not awaiting OTP verification");
        }

        OffsetDateTime now = OffsetDateTime.now();

        if (consent.getOtpExpiresAt() == null
                || !now.isBefore(consent.getOtpExpiresAt())) {

            expireConsent(consent);

            return consentMapper.toResponse(
                    consentRepository.save(consent));
        }

        int currentAttempts = consent.getOtpAttempts() == null
                ? 0
                : consent.getOtpAttempts();

        if (currentAttempts >= maxOtpAttempts) {

            expireConsent(consent);

            return consentMapper.toResponse(
                    consentRepository.save(consent));
        }

        if (consent.getOtpHash() == null
                || consent.getOtpHash().isBlank()) {

            expireConsent(consent);

            return consentMapper.toResponse(
                    consentRepository.save(consent));
        }

        String submittedHash = hashOtp(
                consent.getId(),
                consent.getOwnerMobile(),
                submittedOtp,
                consent.getOtpReference());

        boolean matches = MessageDigest.isEqual(
                submittedHash.getBytes(StandardCharsets.UTF_8),
                consent.getOtpHash().getBytes(StandardCharsets.UTF_8)
        );

        if (!matches) {

            int updatedAttempts = currentAttempts + 1;

            consent.setOtpAttempts(updatedAttempts);

            if (updatedAttempts >= maxOtpAttempts) {
                expireConsent(consent);
            }

            return consentMapper.toResponse(
                    consentRepository.save(consent));
        }

        // OTP successfully verified.

        consent.setConsentStatus(OwnershipConsentStatus.VERIFIED);
        consent.setVerifiedAt(now);

        clearOtp(consent);

        /*
         * Update vehicle ownership verification in the same
         * database transaction as the consent verification.
         */
        int updated = vehicleRepository.markOwnerConsentVerified(
                consent.getVehicleId()
        );

        if (updated != 1) {
            throw new IllegalStateException(
                    "Unable to update vehicle ownership consent status");
        }

        VehicleOwnershipConsent savedConsent =
                consentRepository.save(consent);

        return consentMapper.toResponse(savedConsent);
    }

    // =========================================================
    // REJECT CONSENT
    // =========================================================

    public VehicleOwnershipConsentResponse rejectConsent(
            UUID consentId,
            String reason) {

        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException(
                    "Rejection reason is required");
        }

        String normalizedReason = reason.trim();

        if (normalizedReason.length() > 500) {
            throw new IllegalArgumentException(
                    "Rejection reason cannot exceed 500 characters");
        }

        requireAdminOrOperations();

        VehicleOwnershipConsent consent =
                getConsentForUpdate(consentId);

        validatePendingOrOtpSent(consent);

        consent.setConsentStatus(OwnershipConsentStatus.REJECTED);
        consent.setRejectionReason(normalizedReason);

        clearOtp(consent);

        return consentMapper.toResponse(
                consentRepository.save(consent));
    }

    // =========================================================
    // CANCEL CONSENT
    // =========================================================

    public VehicleOwnershipConsentResponse cancelConsent(
            UUID consentId) {

        VehicleOwnershipConsent consent =
                getConsentForUpdate(consentId);

        if (!authenticatedDriverProvider.isAdminOrOperations()) {
            UUID authenticatedDriverId =
                    authenticatedDriverProvider.requireDriverId();

            if (consent.getDriverId() == null
                    || !consent.getDriverId().equals(authenticatedDriverId)) {
                throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.FORBIDDEN,
                        "You are not authorized to cancel this consent."
                );
            }
        }

        validatePendingOrOtpSent(consent);

        consent.setConsentStatus(OwnershipConsentStatus.CANCELLED);

        clearOtp(consent);

        return consentMapper.toResponse(
                consentRepository.save(consent));
    }

    // =========================================================
    // GET CONSENT BY ID
    // =========================================================

    @Transactional(readOnly = true)
    public VehicleOwnershipConsentResponse getConsentById(
            UUID consentId) {

        if (consentId == null) {
            throw new IllegalArgumentException(
                    "Consent ID is required");
        }

        VehicleOwnershipConsent consent =
                consentRepository.findById(consentId)
                        .orElseThrow(() -> new ResourceNotFoundException(
                                "Consent not found: " + consentId));

        requireConsentAccess(consent);

        return consentMapper.toResponse(consent);
    }

    // =========================================================
    // GET CONSENTS BY VEHICLE
    // =========================================================

    @Transactional(readOnly = true)
    public List<VehicleOwnershipConsentResponse> getConsentsByVehicle(
            UUID vehicleId) {

        requireAdminOrOperations();

        if (vehicleId == null) {
            throw new IllegalArgumentException(
                    "Vehicle ID is required");
        }

        if (!vehicleRepository.existsById(vehicleId)) {
            throw new ResourceNotFoundException(
                    "Vehicle not found: " + vehicleId);
        }

        return consentRepository
                .findAllByVehicleIdOrderByCreatedAtDesc(vehicleId)
                .stream()
                .map(consentMapper::toResponse)
                .toList();
    }

    // =========================================================
    // GET CONSENTS BY DRIVER
    // =========================================================

    @Transactional(readOnly = true)
    public List<VehicleOwnershipConsentResponse> getConsentsByDriver(
            UUID driverId) {

        requireAdminOrOperations();

        if (driverId == null) {
            throw new IllegalArgumentException(
                    "Driver ID is required");
        }

        return consentRepository
                .findAllByDriverIdOrderByCreatedAtDesc(driverId)
                .stream()
                .map(consentMapper::toResponse)
                .toList();
    }

    // =========================================================
    // GET LATEST CONSENT BY VEHICLE
    // =========================================================

    @Transactional(readOnly = true)
    public VehicleOwnershipConsentResponse getLatestConsentByVehicle(
            UUID vehicleId) {

        if (vehicleId == null) {
            throw new IllegalArgumentException(
                    "Vehicle ID is required");
        }

        Vehicle vehicle = vehicleRepository.findById(vehicleId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Vehicle not found: " + vehicleId));

        if (!authenticatedDriverProvider.isAdminOrOperations()) {
            UUID authenticatedDriverId =
                    authenticatedDriverProvider.requireDriverId();

            if (vehicle.getDriverId() == null
                    || !vehicle.getDriverId().equals(authenticatedDriverId)) {
                throw new org.springframework.security.access.AccessDeniedException(
                        "You are not authorized to access this vehicle's consent.");
            }
        }

        VehicleOwnershipConsent consent = consentRepository
                .findFirstByVehicleIdOrderByCreatedAtDesc(vehicleId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No consent found for vehicle: " + vehicleId));

        return consentMapper.toResponse(consent);
    }

    // =========================================================
    // INTERNAL METHODS
    // =========================================================

    private void requireAdminOrOperations() {
        if (!authenticatedDriverProvider.isAdminOrOperations()) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "Only Admin or Operations users can access this operation.");
        }
    }

    private void requireConsentAccess(VehicleOwnershipConsent consent) {
        if (authenticatedDriverProvider.isAdminOrOperations()) {
            return;
        }

        UUID authenticatedDriverId =
                authenticatedDriverProvider.requireDriverId();

        if (consent.getDriverId() == null
                || !consent.getDriverId().equals(authenticatedDriverId)) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "You are not authorized to access this consent.");
        }
    }

    private VehicleOwnershipConsent getConsentForUpdate(
            UUID consentId) {

        if (consentId == null) {
            throw new IllegalArgumentException(
                    "Consent ID is required");
        }

        return consentRepository.findByIdForUpdate(consentId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Consent not found: " + consentId));
    }

    private void validatePendingOrOtpSent(
            VehicleOwnershipConsent consent) {

        if (consent.getConsentStatus()
                != OwnershipConsentStatus.PENDING
                && consent.getConsentStatus()
                != OwnershipConsentStatus.OTP_SENT) {

            throw new IllegalStateException(
                    "Only pending or OTP-sent consent requests can be changed");
        }
    }

    private String generateOtp() {

        int upperBound = (int) Math.pow(10, otpLength);

        int otp = secureRandom.nextInt(upperBound);

        return String.format(
                "%0" + otpLength + "d",
                otp
        );
    }

    private String hashOtp(
            UUID consentId,
            String ownerMobile,
            String otp,
            String otpReference) {

        if (consentId == null
                || ownerMobile == null
                || otp == null
                || otpReference == null
                || otpReference.isBlank()) {
            throw new IllegalArgumentException(
                    "OTP verification context is incomplete");
        }

        try {
            Mac mac = Mac.getInstance("HmacSHA256");

            SecretKeySpec secretKey = new SecretKeySpec(
                    otpHmacSecret.getBytes(StandardCharsets.UTF_8),
                    "HmacSHA256"
            );

            mac.init(secretKey);

            String payload = "VEHICLE_OWNER_CONSENT:"
                    + consentId + ":"
                    + normalizeMobileNumber(ownerMobile) + ":"
                    + otpReference + ":"
                    + otp;

            byte[] hash = mac.doFinal(
                    payload.getBytes(StandardCharsets.UTF_8));

            return HexFormat.of().formatHex(hash);

        } catch (Exception exception) {
            throw new IllegalStateException(
                    "Unable to securely process OTP",
                    exception
            );
        }
    }

    private void clearOtp(VehicleOwnershipConsent consent) {

        consent.setOtpHash(null);
        consent.setOtpReference(null);
        consent.setOtpExpiresAt(null);
    }

    private void expireConsent(VehicleOwnershipConsent consent) {

        consent.setConsentStatus(OwnershipConsentStatus.EXPIRED);

        clearOtp(consent);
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
                    "Enter a valid Indian mobile number");
        }

        return "+91" + normalized;
    }

    private void validateConfiguration() {

        if (otpHmacSecret == null
                || otpHmacSecret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalArgumentException(
                    "OTP HMAC secret must contain at least 32 bytes");
        }

        if (otpLength < 4 || otpLength > 8) {
            throw new IllegalArgumentException(
                    "OTP length must be between 4 and 8 digits");
        }

        if (otpExpiryMinutes < 1 || otpExpiryMinutes > 30) {
            throw new IllegalArgumentException(
                    "OTP expiry must be between 1 and 30 minutes");
        }

        if (maxOtpAttempts < 1 || maxOtpAttempts > 10) {
            throw new IllegalArgumentException(
                    "Maximum OTP attempts must be between 1 and 10");
        }
    }
}
