package com.mobility.driverservice.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Base64;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class PayoutEncryptionServiceTest {

    private String validKey;
    private PayoutEncryptionService service;

    @BeforeEach
    void setUp() {
        validKey = Base64.getEncoder().encodeToString(new byte[32]);
        service = new PayoutEncryptionService(validKey);
    }

    @Test
    void shouldEncryptAndDecryptPlainText() {
        String plainText = "1234567890123456";

        String encrypted = service.encrypt(plainText);

        assertThat(encrypted).isNotBlank();
        assertThat(encrypted).isNotEqualTo(plainText);
        assertThat(service.decrypt(encrypted)).isEqualTo(plainText);
    }

    @Test
    void shouldGenerateDifferentCipherTextsForSamePlainText() {
        String plainText = "987654321012";

        String first = service.encrypt(plainText);
        String second = service.encrypt(plainText);

        assertThat(first).isNotEqualTo(second);
        assertThat(service.decrypt(first)).isEqualTo(plainText);
        assertThat(service.decrypt(second)).isEqualTo(plainText);
    }

    @Test
    void shouldSupportUnicodeText() {
        String plainText = "driver.payments@example.com";

        assertThat(service.decrypt(service.encrypt(plainText)))
                .isEqualTo(plainText);
    }

    @Test
    void shouldRejectNullPlainText() {
        assertThatThrownBy(() -> service.encrypt(null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("Cannot encrypt an empty value.");
    }

    @Test
    void shouldRejectBlankPlainText() {
        assertThatThrownBy(() -> service.encrypt("   "))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void shouldRejectNullEncryptedText() {
        assertThatThrownBy(() -> service.decrypt(null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("Encrypted value cannot be empty.");
    }

    @Test
    void shouldRejectBlankEncryptedText() {
        assertThatThrownBy(() -> service.decrypt(" "))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void shouldRejectInvalidBase64Key() {
        assertThatThrownBy(() -> new PayoutEncryptionService("not-valid-base64!"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Payout encryption key must be valid Base64.");
    }

    @Test
    void shouldRejectKeyWithIncorrectLength() {
        String shortKey = Base64.getEncoder()
                .encodeToString(new byte[16]);

        assertThatThrownBy(() -> new PayoutEncryptionService(shortKey))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Payout encryption key must decode to exactly 32 bytes.");
    }

    @Test
    void shouldRejectEncryptedValueShorterThanIv() {
        String invalidValue = Base64.getEncoder()
                .encodeToString(new byte[12]);

        assertThatThrownBy(() -> service.decrypt(invalidValue))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Unable to decrypt payout information.");
    }

    @Test
    void shouldRejectTamperedCipherText() {
        byte[] encryptedBytes = Base64.getDecoder()
                .decode(service.encrypt("123456789012"));

        encryptedBytes[encryptedBytes.length - 1] ^= 1;

        String tampered = Base64.getEncoder()
                .encodeToString(encryptedBytes);

        assertThatThrownBy(() -> service.decrypt(tampered))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Unable to decrypt payout information.");
    }

    @Test
    void shouldRejectCipherTextEncryptedWithAnotherKey() {
        String encrypted = service.encrypt("123456789012");

        String anotherKey = Base64.getEncoder()
                .encodeToString(new byte[32]);

        byte[] differentKeyBytes = new byte[32];
        differentKeyBytes[0] = 1;

        anotherKey = Base64.getEncoder()
                .encodeToString(differentKeyBytes);

        PayoutEncryptionService anotherService =
                new PayoutEncryptionService(anotherKey);

        assertThatThrownBy(() -> anotherService.decrypt(encrypted))
                .isInstanceOf(IllegalStateException.class);
    }
}
