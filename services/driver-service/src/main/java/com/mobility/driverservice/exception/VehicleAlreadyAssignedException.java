package com.mobility.driverservice.exception;

public class VehicleAlreadyAssignedException extends RuntimeException {
    public VehicleAlreadyAssignedException(String message) {
        super(message);
    }
}
