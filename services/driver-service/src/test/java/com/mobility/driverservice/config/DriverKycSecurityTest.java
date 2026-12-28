
package com.mobility.driverservice.config;

import static org.mockito.Mockito.verify;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.security.KeyStore;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.mobility.driverservice.controller.DriverKycController;
import com.mobility.driverservice.controller.DriverKycReviewController;
import com.mobility.driverservice.service.DriverKycReviewService;
import com.mobility.driverservice.service.DriverKycService;

@WebMvcTest(controllers = {
        DriverKycController.class,
        DriverKycReviewController.class
})
@Import(SecurityConfig.class)
@TestPropertySource(properties = {
        "security.jwt.keystore-location=file:/tmp/yellaride-test-keystore.p12",
        "security.jwt.keystore-password=test-password",
        "security.jwt.key-alias=driver-jwt",
        "security.jwt.issuer=yellaride-driver",
        "security.jwt.audience=driver-api"
})
class DriverKycSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private DriverKycService driverKycService;

    @MockitoBean
    private DriverKycReviewService driverKycReviewService;

    @MockitoBean
    private JwtEncoder jwtEncoder;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @MockitoBean
    private KeyStore keyStore;

    @MockitoBean
    private RSAPrivateKey jwtPrivateKey;

    @MockitoBean
    private RSAPublicKey jwtPublicKey;

    private static final UUID USER_ID =
            UUID.fromString("22222222-2222-2222-2222-222222222222");

    @MockitoBean

    private com.mobility.driverservice.service.DriverDocumentService driverDocumentService;


    @MockitoBean

    private com.mobility.driverservice.service.DriverSelfieService driverSelfieService;


    @Test
    void adminCanAccessKycReviewEndpoint() throws Exception {

        mockMvc.perform(get("/api/v1/driver/admin/kyc")
                .with(user("admin")
                        .authorities(
                                new SimpleGrantedAuthority("ROLE_ADMIN")
                        )))
                .andExpect(status().isOk());
    }

    @Test
    void driverCannotAccessAdminKycEndpoint() throws Exception {

        mockMvc.perform(get("/api/v1/driver/admin/kyc")
                .with(user("driver")
                        .authorities(
                                new SimpleGrantedAuthority("ROLE_DRIVER")
                        )))
                .andExpect(status().isForbidden());
    }

    @Test
    void driverApplicantCannotAccessAdminKycEndpoint()
            throws Exception {

        mockMvc.perform(get("/api/v1/driver/admin/kyc")
                .with(user("applicant")
                        .authorities(
                                new SimpleGrantedAuthority(
                                        "ROLE_DRIVER_APPLICANT"
                                )
                        )))
                .andExpect(status().isForbidden());
    }

    @Test
    void operationsCannotAccessAdminKycEndpoint() throws Exception {

        mockMvc.perform(get("/api/v1/driver/admin/kyc")
                .with(user("operations")
                        .authorities(
                                new SimpleGrantedAuthority("ROLE_OPERATIONS")
                        )))
                .andExpect(status().isForbidden());
    }

    @Test
    void unauthenticatedUserCannotAccessAdminKycEndpoint()
            throws Exception {

        mockMvc.perform(get("/api/v1/driver/admin/kyc"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void driverCanSubmitKycUsingAuthenticatedJwt() throws Exception {

        mockMvc.perform(post("/api/v1/driver/kyc/submit")
                .with(jwt()
                        .jwt(token -> token.subject(USER_ID.toString()))
                        .authorities(
                                new SimpleGrantedAuthority("ROLE_DRIVER")
                        )))
                .andExpect(status().isOk());

        verify(driverKycService).submitKyc(USER_ID);
    }

    @Test
    void driverApplicantCanSubmitKycUsingAuthenticatedJwt()
            throws Exception {

        mockMvc.perform(post("/api/v1/driver/kyc/submit")
                .with(jwt()
                        .jwt(token -> token.subject(USER_ID.toString()))
                        .authorities(
                                new SimpleGrantedAuthority(
                                        "ROLE_DRIVER_APPLICANT"
                                )
                        )))
                .andExpect(status().isOk());

        verify(driverKycService).submitKyc(USER_ID);
    }

    @Test
    void forgedUserIdHeaderCannotOverrideJwtSubject()
            throws Exception {

        mockMvc.perform(post("/api/v1/driver/kyc/submit")
                .header(
                        "X-User-Id",
                        "33333333-3333-3333-3333-333333333333"
                )
                .with(jwt()
                        .jwt(token -> token.subject(USER_ID.toString()))
                        .authorities(
                                new SimpleGrantedAuthority("ROLE_DRIVER")
                        )))
                .andExpect(status().isOk());

        verify(driverKycService).submitKyc(USER_ID);
    }

    @Test
    void adminCannotSubmitDriverKyc() throws Exception {

        mockMvc.perform(post("/api/v1/driver/kyc/submit")
                .with(user("admin")
                        .authorities(
                                new SimpleGrantedAuthority("ROLE_ADMIN")
                        )))
                .andExpect(status().isForbidden());
    }

    @Test
    void operationsCannotSubmitDriverKyc() throws Exception {

        mockMvc.perform(post("/api/v1/driver/kyc/submit")
                .with(user("operations")
                        .authorities(
                                new SimpleGrantedAuthority("ROLE_OPERATIONS")
                        )))
                .andExpect(status().isForbidden());
    }

    @Test
    void unauthenticatedUserCannotSubmitDriverKyc()
            throws Exception {

        mockMvc.perform(post("/api/v1/driver/kyc/submit"))
                .andExpect(status().isUnauthorized());
    }
}
