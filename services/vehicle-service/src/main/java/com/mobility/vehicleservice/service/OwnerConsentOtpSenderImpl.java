
package com.mobility.vehicleservice.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("dev")
public class OwnerConsentOtpSenderImpl implements OwnerConsentOtpSender {

    private static final Logger logger =
            LoggerFactory.getLogger(OwnerConsentOtpSenderImpl.class);

    @Override
    public void sendOtp(String mobileNumber, String otp) {

        if (mobileNumber == null || mobileNumber.isBlank()) {
            throw new IllegalArgumentException(
                    "Owner mobile number is required");
        }

        if (otp == null || !otp.matches("\\d{6}")) {
            throw new IllegalArgumentException(
                    "A valid six-digit OTP is required");
        }

        // Development only. Never log OTPs in production.
        logger.warn(
                "DEVELOPMENT OTP for mobile ending {}: {}",
                mobileNumber.length() >= 4
                        ? mobileNumber.substring(mobileNumber.length() - 4)
                        : "****",
                otp
        );
    }
}
