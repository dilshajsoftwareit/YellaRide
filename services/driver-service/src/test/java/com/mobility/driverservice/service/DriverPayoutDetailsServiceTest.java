package com.mobility.driverservice.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.driverservice.dto.BankAccountRequest;
import com.mobility.driverservice.dto.BankAccountResponse;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.entity.DriverPayoutDetails;
import com.mobility.driverservice.exception.DriverNotFoundException;
import com.mobility.driverservice.repository.DriverPayoutDetailsRepository;
import com.mobility.driverservice.repository.DriverRepository;

@ExtendWith(MockitoExtension.class)
class DriverPayoutDetailsServiceTest {

    @Mock
    private DriverPayoutDetailsRepository payoutRepository;

    @Mock
    private DriverRepository driverRepository;

    @Mock
    private PayoutEncryptionService encryptionService;

    @InjectMocks
    private DriverPayoutDetailsService service;

    private UUID userId;
    private UUID driverId;
    private Driver driver;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();
        driverId = UUID.randomUUID();

        driver = new Driver();
        driver.setId(driverId);
        driver.setUserId(userId);

        lenient().when(driverRepository.findByIdForUpdate(driverId))
                .thenReturn(Optional.of(driver));
    }

    private BankAccountRequest validBankRequest() {
        BankAccountRequest request = new BankAccountRequest();
        request.setMode("bank");
        request.setAccountHolder(" Pravallika ");
        request.setAccountNumber("123456789012");
        request.setIfscCode("hdfc0001234");
        request.setBankName(" Example Bank ");
        request.setBranchName(" Main Branch ");
        return request;
    }

    private BankAccountRequest validUpiRequest() {
        BankAccountRequest request = new BankAccountRequest();
        request.setMode("upi");
        request.setUpiId("pravallika@okaxis");
        return request;
    }

    @Test
    void shouldSaveBankPayoutDetailsWithEncryptedAccountNumber() {
        BankAccountRequest request = validBankRequest();

        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.of(driver));
        when(payoutRepository.findByDriverId(driverId))
                .thenReturn(Optional.empty());
        when(encryptionService.encrypt("123456789012"))
                .thenReturn("encrypted-account");
        when(encryptionService.decrypt("encrypted-account"))
                .thenReturn("123456789012");
        when(payoutRepository.save(any(DriverPayoutDetails.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        BankAccountResponse response =
                service.savePayoutDetails(userId, request);

        assertThat(response.getMode()).isEqualTo("bank");
        assertThat(response.getAccountHolder()).isEqualTo("Pravallika");
        assertThat(response.getMaskedAccountNumber()).isEqualTo("XXXXXX9012");
        assertThat(response.getIfscCode()).isEqualTo("HDFC0001234");
        assertThat(response.getBankName()).isEqualTo("Example Bank");
        assertThat(response.getBranchName()).isEqualTo("Main Branch");
        assertThat(response.getMaskedUpiId()).isNull();
        assertThat(response.isVerified()).isFalse();

        verify(encryptionService).encrypt("123456789012");
        verify(payoutRepository).save(argThat(payout ->
                "encrypted-account".equals(payout.getAccountNumberEncrypted())
                        && payout.getUpiIdEncrypted() == null
                        && !payout.isVerified()));
    }

    @Test
    void shouldSaveUpiPayoutDetailsAndMaskUpiId() {
        BankAccountRequest request = validUpiRequest();

        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.of(driver));
        when(payoutRepository.findByDriverId(driverId))
                .thenReturn(Optional.empty());
        when(encryptionService.encrypt("pravallika@okaxis"))
                .thenReturn("encrypted-upi");
        when(encryptionService.decrypt("encrypted-upi"))
                .thenReturn("pravallika@okaxis");
        when(payoutRepository.save(any(DriverPayoutDetails.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        BankAccountResponse response =
                service.savePayoutDetails(userId, request);

        assertThat(response.getMode()).isEqualTo("upi");
        assertThat(response.getMaskedUpiId()).isEqualTo("p****@okaxis");
        assertThat(response.getMaskedAccountNumber()).isNull();
        assertThat(response.getAccountHolder()).isNull();
        assertThat(response.isVerified()).isFalse();

        verify(encryptionService).encrypt("pravallika@okaxis");
        verify(payoutRepository).save(argThat(payout ->
                "encrypted-upi".equals(payout.getUpiIdEncrypted())
                        && payout.getAccountNumberEncrypted() == null
                        && payout.getIfscCode() == null));
    }

    @Test
    void shouldNormalizePayoutModeAndBankFields() {
        BankAccountRequest request = validBankRequest();
        request.setMode(" BANK ");

        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.of(driver));
        when(payoutRepository.findByDriverId(driverId))
                .thenReturn(Optional.empty());
        when(encryptionService.encrypt(anyString()))
                .thenReturn("encrypted");
        when(encryptionService.decrypt("encrypted"))
                .thenReturn("123456789012");
        when(payoutRepository.save(any(DriverPayoutDetails.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        BankAccountResponse response =
                service.savePayoutDetails(userId, request);

        assertThat(response.getMode()).isEqualTo("bank");
        assertThat(response.getIfscCode()).isEqualTo("HDFC0001234");
    }

    @Test
    void shouldUpdateExistingPayoutAndResetVerification() {
        DriverPayoutDetails existing = new DriverPayoutDetails();
        existing.setDriverId(driverId);
        existing.setMode("upi");
        existing.setUpiIdEncrypted("old-upi");
        existing.setVerified(true);

        BankAccountRequest request = validBankRequest();

        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.of(driver));
        when(payoutRepository.findByDriverId(driverId))
                .thenReturn(Optional.of(existing));
        when(encryptionService.encrypt(anyString()))
                .thenReturn("new-encrypted-account");
        when(encryptionService.decrypt("new-encrypted-account"))
                .thenReturn("123456789012");
        when(payoutRepository.save(any(DriverPayoutDetails.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        BankAccountResponse response =
                service.savePayoutDetails(userId, request);

        assertThat(response.isVerified()).isFalse();
        assertThat(existing.getMode()).isEqualTo("bank");
        assertThat(existing.getUpiIdEncrypted()).isNull();
        assertThat(existing.getAccountNumberEncrypted())
                .isEqualTo("new-encrypted-account");
    }

    @Test
    void shouldRejectNullUserIdWhenSaving() {
        assertThatThrownBy(() -> service.savePayoutDetails(null, validBankRequest()))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(exception -> assertThat(
                        ((ResponseStatusException) exception).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST));

        verifyNoInteractions(driverRepository, payoutRepository);
    }

    @Test
    void shouldRejectNullRequest() {
        assertBadRequest(() -> service.savePayoutDetails(userId, null));
        verifyNoInteractions(driverRepository, payoutRepository);
    }

    @Test
    void shouldRejectMissingPayoutMode() {
        BankAccountRequest request = validBankRequest();
        request.setMode(" ");

        assertBadRequest(() -> service.savePayoutDetails(userId, request));
        verifyNoInteractions(driverRepository, payoutRepository);
    }

    @Test
    void shouldRejectUnsupportedPayoutMode() {
        BankAccountRequest request = validBankRequest();
        request.setMode("cash");

        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.of(driver));

        assertBadRequest(() -> service.savePayoutDetails(userId, request));

        verifyNoInteractions(payoutRepository);
    }

    @Test
    void shouldRejectMissingDriverWhenSaving() {
        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.savePayoutDetails(userId, validBankRequest()))
                .isInstanceOf(DriverNotFoundException.class);

        verifyNoInteractions(payoutRepository);
    }

    @Test
    void shouldRejectMissingBankAccountHolder() {
        BankAccountRequest request = validBankRequest();
        request.setAccountHolder(" ");

        assertBankValidationFails(request);
    }

    @Test
    void shouldRejectMissingBankAccountNumber() {
        BankAccountRequest request = validBankRequest();
        request.setAccountNumber(null);

        assertBankValidationFails(request);
    }

    @Test
    void shouldRejectNonNumericBankAccountNumber() {
        BankAccountRequest request = validBankRequest();
        request.setAccountNumber("12345ABC");

        assertBankValidationFails(request);
    }

    @Test
    void shouldRejectInvalidIfscCode() {
        BankAccountRequest request = validBankRequest();
        request.setIfscCode("INVALID");

        assertBankValidationFails(request);
    }

    @Test
    void shouldRejectMissingBankName() {
        BankAccountRequest request = validBankRequest();
        request.setBankName(null);

        assertBankValidationFails(request);
    }

    @Test
    void shouldRejectMissingBranchName() {
        BankAccountRequest request = validBankRequest();
        request.setBranchName(" ");

        assertBankValidationFails(request);
    }

    @Test
    void shouldRejectInvalidUpiId() {
        BankAccountRequest request = validUpiRequest();
        request.setUpiId("invalid-upi");

        assertUpiValidationFails(request);
    }

    @Test
    void shouldRejectMissingUpiId() {
        BankAccountRequest request = validUpiRequest();
        request.setUpiId(null);

        assertUpiValidationFails(request);
    }

    @Test
    void shouldRejectNullUserIdWhenRetrieving() {
        assertThatThrownBy(() -> service.getPayoutDetails(null))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(exception -> assertThat(
                        ((ResponseStatusException) exception).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST));

        verifyNoInteractions(driverRepository, payoutRepository);
    }

    @Test
    void shouldRejectMissingDriverWhenRetrieving() {
        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getPayoutDetails(userId))
                .isInstanceOf(DriverNotFoundException.class);

        verifyNoInteractions(payoutRepository);
    }

    @Test
    void shouldReturnNotFoundWhenPayoutDetailsDoNotExist() {
        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.of(driver));
        when(payoutRepository.findByDriverId(driverId))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getPayoutDetails(userId))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(exception -> assertThat(
                        ((ResponseStatusException) exception).getStatusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void shouldRetrieveAndMaskExistingBankPayoutDetails() {
        DriverPayoutDetails payout = new DriverPayoutDetails();
        payout.setDriverId(driverId);
        payout.setMode("bank");
        payout.setAccountHolder("Pravallika");
        payout.setAccountNumberEncrypted("encrypted-account");
        payout.setIfscCode("HDFC0001234");
        payout.setBankName("Example Bank");
        payout.setBranchName("Main Branch");
        payout.setVerified(true);

        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.of(driver));
        when(payoutRepository.findByDriverId(driverId))
                .thenReturn(Optional.of(payout));
        when(encryptionService.decrypt("encrypted-account"))
                .thenReturn("123456789012");

        BankAccountResponse response = service.getPayoutDetails(userId);

        assertThat(response.getMaskedAccountNumber()).isEqualTo("XXXXXX9012");
        assertThat(response.isVerified()).isTrue();
    }

    @Test
    void shouldMaskShortBankAccountNumberWithoutExposingIt() {
        DriverPayoutDetails payout = new DriverPayoutDetails();
        payout.setMode("bank");
        payout.setAccountNumberEncrypted("encrypted-account");

        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.of(driver));
        when(payoutRepository.findByDriverId(driverId))
                .thenReturn(Optional.of(payout));
        when(encryptionService.decrypt("encrypted-account"))
                .thenReturn("1234");

        BankAccountResponse response = service.getPayoutDetails(userId);

        assertThat(response.getMaskedAccountNumber()).isEqualTo("****");
        assertThat(response.getMaskedAccountNumber()).doesNotContain("1234");
    }

    @Test
    void shouldRetrieveAndMaskExistingUpiPayoutDetails() {
        DriverPayoutDetails payout = new DriverPayoutDetails();
        payout.setMode("upi");
        payout.setUpiIdEncrypted("encrypted-upi");

        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.of(driver));
        when(payoutRepository.findByDriverId(driverId))
                .thenReturn(Optional.of(payout));
        when(encryptionService.decrypt("encrypted-upi"))
                .thenReturn("pravallika@okaxis");

        BankAccountResponse response = service.getPayoutDetails(userId);

        assertThat(response.getMaskedUpiId()).isEqualTo("p****@okaxis");
        assertThat(response.getMaskedUpiId()).doesNotContain("pravallika");
    }

    private void assertBankValidationFails(BankAccountRequest request) {
        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.of(driver));

        assertBadRequest(() -> service.savePayoutDetails(userId, request));

        verify(payoutRepository, never()).save(any());
    }

    private void assertUpiValidationFails(BankAccountRequest request) {
        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.of(driver));

        assertBadRequest(() -> service.savePayoutDetails(userId, request));

        verify(payoutRepository, never()).save(any());
    }

    private void assertBadRequest(org.assertj.core.api.ThrowableAssert.ThrowingCallable action) {
        assertThatThrownBy(action)
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(exception -> assertThat(
                        ((ResponseStatusException) exception).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST));
    }
}
