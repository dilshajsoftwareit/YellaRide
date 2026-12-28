package com.mobility.driverservice.dto;

import static org.junit.jupiter.api.Assertions.*;

import java.util.Set;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;

class DriverRequestValidationTest {

    private final Validator validator =
            Validation.buildDefaultValidatorFactory().getValidator();

    @Test
    void availabilityRequestRequiresStatus() {
        AvailabilityRequest request = new AvailabilityRequest();

        assertTrue(validator.validate(request).stream()
                .anyMatch(v -> v.getPropertyPath().toString()
                        .equals("availabilityStatus")));

        request.setAvailabilityStatus(
                com.mobility.driverservice.enums.AvailabilityStatus.AVAILABLE);

        assertTrue(validator.validate(request).isEmpty());
    }

    @Test
    void bankAccountRequestAcceptsValidBankDetails() {
        BankAccountRequest request = new BankAccountRequest();
        request.setMode("bank");
        request.setAccountHolder("Test Driver");
        request.setAccountNumber("1234567890");
        request.setIfscCode("HDFC0123456");
        request.setBankName("Example Bank");
        request.setBranchName("Main Branch");

        assertTrue(validator.validate(request).isEmpty());
    }

    @Test
    void bankAccountRequestAcceptsValidUpiDetails() {
        BankAccountRequest request = new BankAccountRequest();
        request.setMode("upi");
        request.setUpiId("driver@example");

        assertTrue(validator.validate(request).isEmpty());
    }

    @Test
    void bankAccountRequestRejectsInvalidModeAndAccountNumber() {
        BankAccountRequest request = new BankAccountRequest();
        request.setMode("BANK");
        request.setAccountNumber("ABC123");

        Set<ConstraintViolation<BankAccountRequest>> violations =
                validator.validate(request);

        assertTrue(violations.stream().anyMatch(
                v -> v.getPropertyPath().toString().equals("mode")));
        assertTrue(violations.stream().anyMatch(
                v -> v.getPropertyPath().toString().equals("accountNumber")));
    }

    @Test
    void bankAccountRequestRejectsInvalidIfscAndUpi() {
        BankAccountRequest request = new BankAccountRequest();
        request.setMode("bank");
        request.setIfscCode("INVALID");
        request.setUpiId("not a valid upi");

        Set<ConstraintViolation<BankAccountRequest>> violations =
                validator.validate(request);

        assertTrue(violations.stream().anyMatch(
                v -> v.getPropertyPath().toString().equals("ifscCode")));
        assertTrue(violations.stream().anyMatch(
                v -> v.getPropertyPath().toString().equals("upiId")));
    }

    @Test
    void personalDetailsRequestAcceptsValidValues() {
        DriverPersonalDetailsRequest request =
                new DriverPersonalDetailsRequest();
        request.setAvatarUri("https://example.com/avatar.png");
        request.setGender("Female");
        request.setEmergencyContactPhone("9876543210");

        assertTrue(validator.validate(request).isEmpty());
    }

    @Test
    void personalDetailsRequestRejectsInvalidGenderAndPhone() {
        DriverPersonalDetailsRequest request =
                new DriverPersonalDetailsRequest();
        request.setGender("unknown");
        request.setEmergencyContactPhone("12345");

        Set<ConstraintViolation<DriverPersonalDetailsRequest>> violations =
                validator.validate(request);

        assertTrue(violations.stream().anyMatch(
                v -> v.getPropertyPath().toString().equals("gender")));
        assertTrue(violations.stream().anyMatch(
                v -> v.getPropertyPath().toString()
                        .equals("emergencyContactPhone")));
    }

    @Test
    void documentRequestRequiresTypeAndFile() {
        DriverDocumentRequest request = new DriverDocumentRequest();

        Set<ConstraintViolation<DriverDocumentRequest>> violations =
                validator.validate(request);

        assertTrue(violations.stream().anyMatch(
                v -> v.getPropertyPath().toString().equals("type")));
        assertTrue(violations.stream().anyMatch(
                v -> v.getPropertyPath().toString().equals("file")));
    }

    @Test
    void documentRequestAcceptsValidRequiredFields() {
        DriverDocumentRequest request = new DriverDocumentRequest();
        request.setType("licence");
        request.setFile(new MockMultipartFile(
                "file", "licence.pdf", "application/pdf",
                "sample".getBytes()));

        assertTrue(validator.validate(request).isEmpty());
    }

    @Test
    void documentRequestRejectsOversizedDocumentNumber() {
        DriverDocumentRequest request = new DriverDocumentRequest();
        request.setType("licence");
        request.setFile(new MockMultipartFile(
                "file", "licence.pdf", "application/pdf",
                "sample".getBytes()));
        request.setDocumentNumber("A".repeat(101));

        assertTrue(validator.validate(request).stream()
                .anyMatch(v -> v.getPropertyPath().toString()
                        .equals("documentNumber")));
    }

    @Test
    void registrationRequestRejectsOversizedLicenseNumber() {
        DriverRegistrationRequest request = new DriverRegistrationRequest();
        request.setLicenseNumber("A".repeat(51));

        assertTrue(validator.validate(request).stream()
                .anyMatch(v -> v.getPropertyPath().toString()
                        .equals("licenseNumber")));
    }

    @Test
    void updateRequestRequiresNonBlankLicenseNumber() {
        DriverUpdateRequest request = new DriverUpdateRequest();

        assertTrue(validator.validate(request).stream()
                .anyMatch(v -> v.getPropertyPath().toString()
                        .equals("licenseNumber")));

        request.setLicenseNumber("DL1234567890");

        assertTrue(validator.validate(request).isEmpty());
    }

    @Test
    void updateRequestRejectsOversizedLicenseNumber() {
        DriverUpdateRequest request = new DriverUpdateRequest();
        request.setLicenseNumber("A".repeat(51));

        assertTrue(validator.validate(request).stream()
                .anyMatch(v -> v.getPropertyPath().toString()
                        .equals("licenseNumber")));
    }

    @Test
    void kycReviewDecisionAcceptsReasonWithinLimit() {
        DriverKycReviewDecisionRequest request =
                new DriverKycReviewDecisionRequest();
        request.setApproved(false);
        request.setReason("Document is unclear.");

        assertTrue(validator.validate(request).isEmpty());
    }

    @Test
    void kycReviewDecisionRejectsReasonOver500Characters() {
        DriverKycReviewDecisionRequest request =
                new DriverKycReviewDecisionRequest();
        request.setReason("R".repeat(501));

        assertTrue(validator.validate(request).stream()
                .anyMatch(v -> v.getPropertyPath().toString()
                        .equals("reason")));
    }
}
