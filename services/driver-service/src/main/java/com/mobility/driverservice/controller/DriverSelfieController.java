
package com.mobility.driverservice.controller;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.driverservice.dto.DriverSelfieResponse;
import com.mobility.driverservice.security.AuthenticatedUser;
import com.mobility.driverservice.service.DriverSelfieService;
import com.mobility.driverservice.service.DriverSelfieService.SelfieFile;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/driver/selfie")
public class DriverSelfieController {

    private final DriverSelfieService selfieService;

    public DriverSelfieController(DriverSelfieService selfieService) {
        this.selfieService = selfieService;
    }

    /**
     * Uploads or replaces the authenticated driver's selfie.
     */
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<DriverSelfieResponse> uploadSelfie(
            @AuthenticationPrincipal Jwt jwt,
            @RequestPart("selfie") MultipartFile selfie) {

        UUID authenticatedUserId = AuthenticatedUser.getUserId(jwt);

        DriverSelfieResponse response =
                selfieService.uploadSelfie(authenticatedUserId, selfie);

        return ResponseEntity.ok(response);
    }

    /**
     * Retrieves the authenticated user's selfie.
     */
    @GetMapping(produces = {
            MediaType.IMAGE_JPEG_VALUE,
            MediaType.IMAGE_PNG_VALUE
    })
    public ResponseEntity<byte[]> getSelfie(
            @AuthenticationPrincipal Jwt jwt) {

        UUID authenticatedUserId = AuthenticatedUser.getUserId(jwt);

        SelfieFile selfieFile =
                selfieService.getSelfieFile(authenticatedUserId);

        MediaType contentType =
                MediaType.parseMediaType(selfieFile.contentType());

        if (!MediaType.IMAGE_JPEG.equals(contentType)
                && !MediaType.IMAGE_PNG.equals(contentType)) {

            throw new ResponseStatusException(
                    HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                    "Unsupported selfie image format."
            );
        }

        return ResponseEntity.ok()
                .contentType(contentType)
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .body(selfieFile.content());
    }
}
