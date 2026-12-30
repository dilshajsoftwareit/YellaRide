package com.mobility.vehicleservice.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.lang.reflect.Method;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

import com.mobility.vehicleservice.dto.VehicleRequest;
import com.mobility.vehicleservice.dto.VehicleOwnershipConsentRequest;

class DriverEndpointAuthorizationAnnotationTest {

    private static final String DRIVER = "hasRole('DRIVER')";

    @Test
    void driverOnlyKycControllersMustDeclareDriverRole() {
        List<Class<?>> controllers = List.of(
                KycDocumentResubmissionController.class,
                KycIdentityUploadController.class,
                KycRcUploadController.class,
                KycStatusController.class,
                KycSubmissionController.class,
                KycVehiclePhotoController.class
        );

        for (Class<?> controller : controllers) {
            PreAuthorize annotation = controller.getAnnotation(PreAuthorize.class);
            assertNotNull(annotation, controller.getSimpleName() + " must declare @PreAuthorize");
            assertEquals(DRIVER, annotation.value());
        }
    }

    @Test
    void vehicleRegistrationMustBeDriverOnly() throws Exception {
        assertMethodRole(VehicleController.class, "registerVehicle",
                DRIVER, VehicleRequest.class);
    }

    @Test
    void ownershipConsentCreationAndOtpSendingMustBeDriverOnly() throws Exception {
        assertMethodRole(VehicleOwnershipConsentController.class, "createConsent",
                DRIVER, VehicleOwnershipConsentRequest.class);
        assertMethodRole(VehicleOwnershipConsentController.class, "sendOtp",
                DRIVER, UUID.class);
    }

    @Test
    void ownerOtpVerificationMustRemainPublicAtMethodLevel() throws Exception {
        Method method = VehicleOwnershipConsentController.class.getMethod(
                "verifyOtp", UUID.class,
                VehicleOwnershipConsentController.VerifyOtpRequest.class);
        assertNull(method.getAnnotation(PreAuthorize.class));
    }

    @Test
    void consentRejectionMustRemainAdminOrOperationsOnly() throws Exception {
        assertMethodRole(VehicleOwnershipConsentController.class, "rejectConsent",
                "hasAnyRole('ADMIN', 'OPERATIONS')", UUID.class,
                VehicleOwnershipConsentController.RejectConsentRequest.class);
    }

    private void assertMethodRole(Class<?> controller, String methodName,
            String expectedExpression, Class<?>... parameterTypes) throws Exception {
        Method method = controller.getMethod(methodName, parameterTypes);
        PreAuthorize annotation = method.getAnnotation(PreAuthorize.class);
        assertNotNull(annotation, controller.getSimpleName() + "." + methodName
                + " must declare @PreAuthorize");
        assertEquals(expectedExpression, annotation.value());
    }
}
