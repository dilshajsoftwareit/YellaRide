
package com.mobility.driverservice.exception;

public class UserProfileServiceUnavailableException extends RuntimeException {

    public UserProfileServiceUnavailableException(
            String message,
            Throwable cause) {
        super(message, cause);
    }
}
