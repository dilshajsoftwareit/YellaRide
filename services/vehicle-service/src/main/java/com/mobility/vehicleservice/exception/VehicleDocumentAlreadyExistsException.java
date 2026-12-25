
package com.mobility.vehicleservice.exception;

public class VehicleDocumentAlreadyExistsException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    public VehicleDocumentAlreadyExistsException(String message) {
        super(message);
    }
}
