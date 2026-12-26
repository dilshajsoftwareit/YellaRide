package com.mobility.driverservice.exception;

public class DuplicateLicenseException extends RuntimeException {

    public DuplicateLicenseException(String message) {
        super(message);
    }
}