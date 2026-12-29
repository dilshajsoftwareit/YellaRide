
package com.mobility.driverservice.config;

import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.security.KeyStore;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.mobility.driverservice.controller.DriverKycReviewController;
import com.mobility.driverservice.service.DriverDocumentService;
import com.mobility.driverservice.service.DriverKycReviewService;
import com.mobility.driverservice.service.DriverSelfieService;

@WebMvcTest(controllers = DriverKycReviewController.class)
@Import(SecurityConfig.class)
@TestPropertySource(properties = {
        "security.jwt.keystore-location=classpath:test-keystore.p12",
        "security.jwt.keystore-password=test-password",
        "security.jwt.key-alias=test-key",
        "security.jwt.issuer=https://yellaride.test",
        "security.jwt.audience=yellaride-test"
})
class DriverKycReviewEndpointSecurityTest {

    private static final UUID DRIVER_ID =
            UUID.fromString("11111111-1111-1111-1111-111111111111");

    private static final UUID DOCUMENT_ID =
            UUID.fromString("22222222-2222-2222-2222-222222222222");

    private static final List<String> NON_ADMIN_ROLES =
            List.of("DRIVER", "DRIVER_APPLICANT", "OPERATIONS");

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private DriverKycReviewService reviewService;

    @MockitoBean
    private DriverDocumentService documentService;

    @MockitoBean
    private DriverSelfieService selfieService;

    @MockitoBean
    private KeyStore keyStore;

    @MockitoBean
    private RSAPrivateKey jwtPrivateKey;

    @MockitoBean
    private RSAPublicKey jwtPublicKey;

    @MockitoBean
    private JwtEncoder jwtEncoder;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    private void assertForbiddenForEveryNonAdminRole(
            Supplier<MockHttpServletRequestBuilder> requestSupplier)
            throws Exception {

        for (String role : NON_ADMIN_ROLES) {
            mockMvc.perform(
                    requestSupplier.get()
                            .with(user("test-user").roles(role))
            ).andExpect(status().isForbidden());
        }
    }

    @Test
    void nonAdminRolesCannotListPendingKycApplications()
            throws Exception {

        assertForbiddenForEveryNonAdminRole(
                () -> get("/api/v1/driver/admin/kyc")
        );

        verifyNoInteractions(reviewService);
    }

    @Test
    void nonAdminRolesCannotViewKycApplication()
            throws Exception {

        assertForbiddenForEveryNonAdminRole(
                () -> get(
                        "/api/v1/driver/admin/kyc/{driverId}",
                        DRIVER_ID
                )
        );

        verifyNoInteractions(reviewService);
    }

    @Test
    void nonAdminRolesCannotApproveOrRejectKycDocuments()
            throws Exception {

        assertForbiddenForEveryNonAdminRole(
                () -> put(
                        "/api/v1/driver/admin/kyc/{driverId}/documents/{documentId}",
                        DRIVER_ID,
                        DOCUMENT_ID
                )
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}")
        );

        verifyNoInteractions(reviewService);
    }

    @Test
    void nonAdminRolesCannotMakeFinalKycDecisions()
            throws Exception {

        assertForbiddenForEveryNonAdminRole(
                () -> put(
                        "/api/v1/driver/admin/kyc/{driverId}/decision",
                        DRIVER_ID
                )
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}")
        );

        verifyNoInteractions(reviewService);
    }

    @Test
    void nonAdminRolesCannotRetrieveKycDocumentFiles()
            throws Exception {

        assertForbiddenForEveryNonAdminRole(
                () -> get(
                        "/api/v1/driver/admin/kyc/{driverId}/documents/{type}/file",
                        DRIVER_ID,
                        "AADHAAR"
                )
        );

        verifyNoInteractions(documentService);
    }

    @Test
    void nonAdminRolesCannotRetrieveKycSelfieFiles()
            throws Exception {

        assertForbiddenForEveryNonAdminRole(
                () -> get(
                        "/api/v1/driver/admin/kyc/{driverId}/selfie/file",
                        DRIVER_ID
                )
        );

        verifyNoInteractions(selfieService);
    }
}
