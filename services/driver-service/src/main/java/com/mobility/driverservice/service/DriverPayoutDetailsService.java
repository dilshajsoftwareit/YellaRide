package com.mobility.driverservice.service;

import java.util.Locale;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.driverservice.dto.BankAccountRequest;
import com.mobility.driverservice.dto.BankAccountResponse;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.entity.DriverPayoutDetails;
import com.mobility.driverservice.exception.DriverNotFoundException;
import com.mobility.driverservice.repository.DriverPayoutDetailsRepository;
import com.mobility.driverservice.repository.DriverRepository;

@Service
public class DriverPayoutDetailsService {

    private final DriverPayoutDetailsRepository payoutRepository;
    private final DriverRepository driverRepository;
    private final PayoutEncryptionService encryptionService;

    public DriverPayoutDetailsService(
            DriverPayoutDetailsRepository payoutRepository,
            DriverRepository driverRepository,
            PayoutEncryptionService encryptionService) {
        this.payoutRepository = payoutRepository;
        this.driverRepository = driverRepository;
        this.encryptionService = encryptionService;
    }

    /**
     * Saves or replaces payout details for the authenticated driver.
     *
     * The driver row is locked before accessing payout details.
     * This serializes concurrent payout updates and initial record creation
     * for the same driver.
     */
    @Transactional
    public BankAccountResponse savePayoutDetails(
            UUID userId, BankAccountRequest request) {

        if (userId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "User ID is required");
        }

        if (request == null || request.getMode() == null
                || request.getMode().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Payout mode is required");
        }

        Driver existingDriver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> new DriverNotFoundException(
                        "Driver not found for user ID: " + userId));

        Driver driver = driverRepository.findByIdForUpdate(existingDriver.getId())
                .orElseThrow(() -> new DriverNotFoundException(
                        "Driver not found for user ID: " + userId));

        String mode = request.getMode().trim().toLowerCase(Locale.ROOT);

        if (!"bank".equals(mode) && !"upi".equals(mode)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Payout mode must be bank or upi");
        }

        DriverPayoutDetails payout = payoutRepository
                .findByDriverId(driver.getId())
                .orElseGet(DriverPayoutDetails::new);

        payout.setDriverId(driver.getId());
        payout.setMode(mode);

        if ("bank".equals(mode)) {
            validateBankDetails(request);

            payout.setAccountHolder(request.getAccountHolder().trim());
            payout.setAccountNumberEncrypted(
                    encryptionService.encrypt(
                            request.getAccountNumber().trim()));
            payout.setIfscCode(
                    request.getIfscCode().trim().toUpperCase(Locale.ROOT));
            payout.setBankName(request.getBankName().trim());
            payout.setBranchName(request.getBranchName().trim());
            payout.setUpiIdEncrypted(null);
        } else {
            validateUpiDetails(request);

            payout.setUpiIdEncrypted(
                    encryptionService.encrypt(request.getUpiId().trim()));
            payout.setAccountHolder(null);
            payout.setAccountNumberEncrypted(null);
            payout.setIfscCode(null);
            payout.setBankName(null);
            payout.setBranchName(null);
        }

        // A changed payout destination must be re-verified
        // by an authorized process.
        payout.setVerified(false);

        return toResponse(payoutRepository.save(payout));
    }

    @Transactional(readOnly = true)
    public BankAccountResponse getPayoutDetails(UUID userId) {

        if (userId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "User ID is required");
        }

        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> new DriverNotFoundException(
                        "Driver not found for user ID: " + userId));

        DriverPayoutDetails payout = payoutRepository
                .findByDriverId(driver.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Payout details not found"));

        return toResponse(payout);
    }

    private void validateBankDetails(BankAccountRequest request) {

        requireValue(request.getAccountHolder(), "Account holder");
        requireValue(request.getAccountNumber(), "Account number");
        requireValue(request.getIfscCode(), "IFSC code");
        requireValue(request.getBankName(), "Bank name");
        requireValue(request.getBranchName(), "Branch name");

        if (!request.getAccountNumber().trim().matches("[0-9]{1,34}")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid bank account number");
        }

        if (!request.getIfscCode().trim()
                .matches("(?i)[A-Z]{4}0[A-Z0-9]{6}")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Invalid IFSC code");
        }
    }

    private void validateUpiDetails(BankAccountRequest request) {

        requireValue(request.getUpiId(), "UPI ID");

        if (!request.getUpiId().trim()
                .matches("[A-Za-z0-9._-]+@[A-Za-z0-9.-]+")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Invalid UPI ID");
        }
    }

    private void requireValue(String value, String field) {

        if (value == null || value.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, field + " is required");
        }
    }

    private BankAccountResponse toResponse(DriverPayoutDetails payout) {

        String maskedAccountNumber = null;
        String maskedUpiId = null;

        if ("bank".equals(payout.getMode())) {
            String accountNumber = encryptionService.decrypt(
                    payout.getAccountNumberEncrypted());
            maskedAccountNumber = maskAccountNumber(accountNumber);

        } else if ("upi".equals(payout.getMode())) {
            String upiId = encryptionService.decrypt(
                    payout.getUpiIdEncrypted());
            maskedUpiId = maskUpiId(upiId);
        }

        return new BankAccountResponse(
                payout.getMode(),
                payout.getAccountHolder(),
                maskedAccountNumber,
                payout.getIfscCode(),
                payout.getBankName(),
                payout.getBranchName(),
                maskedUpiId,
                payout.isVerified());
    }

    private String maskAccountNumber(String accountNumber) {

        if (accountNumber == null || accountNumber.isBlank()) {
            return null;
        }

        if (accountNumber.length() <= 4) {
            return "****";
        }

        return "XXXXXX"
                + accountNumber.substring(accountNumber.length() - 4);
    }

    private String maskUpiId(String upiId) {

        if (upiId == null || upiId.isBlank()) {
            return null;
        }

        int separator = upiId.indexOf('@');

        if (separator <= 0) {
            return "****";
        }

        return upiId.substring(0, 1)
                + "****"
                + upiId.substring(separator);
    }
}
