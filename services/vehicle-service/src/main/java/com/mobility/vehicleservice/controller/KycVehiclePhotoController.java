package com.mobility.vehicleservice.controller;

import java.io.IOException;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.mobility.vehicleservice.dto.VehicleDocumentResponse;
import com.mobility.vehicleservice.enums.VehiclePhotoAngle;
import com.mobility.vehicleservice.service.VehiclePhotoService;

@RestController
@RequestMapping("/kyc/photos")
@PreAuthorize("hasRole('DRIVER')")
public class KycVehiclePhotoController {

    private static final List<VehiclePhotoAngle> DEFAULT_ORDER = List.of(
            VehiclePhotoAngle.FRONT,
            VehiclePhotoAngle.REAR,
            VehiclePhotoAngle.LEFT,
            VehiclePhotoAngle.RIGHT,
            VehiclePhotoAngle.SIDE
    );

    private final VehiclePhotoService vehiclePhotoService;

    public KycVehiclePhotoController(
            VehiclePhotoService vehiclePhotoService) {
        this.vehiclePhotoService = vehiclePhotoService;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<List<VehicleDocumentResponse>> uploadPhotos(
            @RequestParam UUID vehicleId,
            @RequestParam(value = "files", required = false)
            List<MultipartFile> files,
            @RequestParam(value = "angles", required = false)
            List<String> angles,
            @RequestParam(value = "front", required = false)
            MultipartFile front,
            @RequestParam(value = "rear", required = false)
            MultipartFile rear,
            @RequestParam(value = "back", required = false)
            MultipartFile back,
            @RequestParam(value = "left", required = false)
            MultipartFile left,
            @RequestParam(value = "right", required = false)
            MultipartFile right,
            @RequestParam(value = "extra", required = false)
            MultipartFile extra) {

        if (vehicleId == null) {
            throw new IllegalArgumentException("Vehicle ID is required.");
        }

        List<PhotoUpload> uploads = new ArrayList<>();

        boolean namedProvided =
                isPresent(front) || isPresent(rear)
                || isPresent(back) || isPresent(left)
                || isPresent(right) || isPresent(extra);

        boolean filesProvided = files != null && !files.isEmpty();

        if (namedProvided && filesProvided) {
            throw new IllegalArgumentException(
                    "Use named photo fields or files list, not both.");
        }

        if (namedProvided) {

            if (isPresent(rear) && isPresent(back)) {
                throw new IllegalArgumentException(
                        "Provide either rear or back, not both.");
            }

            addIfPresent(uploads, VehiclePhotoAngle.FRONT, front);

            addIfPresent(
                    uploads,
                    VehiclePhotoAngle.REAR,
                    isPresent(rear) ? rear : back
            );

            addIfPresent(uploads, VehiclePhotoAngle.LEFT, left);
            addIfPresent(uploads, VehiclePhotoAngle.RIGHT, right);

            // Legacy three-photo workflow.
            addIfPresent(uploads, VehiclePhotoAngle.SIDE, extra);

            if (angles != null && !angles.isEmpty()) {
                throw new IllegalArgumentException(
                        "Do not send angles with named photo fields.");
            }

        } else if (filesProvided) {

            if (files.size() > DEFAULT_ORDER.size()) {
                throw new IllegalArgumentException(
                        "A maximum of five vehicle photos is accepted.");
            }

            if (angles != null && !angles.isEmpty()
                    && angles.size() != files.size()) {
                throw new IllegalArgumentException(
                        "The number of angles must match the number of files.");
            }

            for (int i = 0; i < files.size(); i++) {
                VehiclePhotoAngle angle =
                        angles == null || angles.isEmpty()
                                ? DEFAULT_ORDER.get(i)
                                : parseAngle(angles.get(i));

                uploads.add(new PhotoUpload(angle, files.get(i)));
            }

        } else {
            throw new IllegalArgumentException(
                    "At least one vehicle photo is required.");
        }

        Set<VehiclePhotoAngle> submitted =
                EnumSet.noneOf(VehiclePhotoAngle.class);

        List<VehicleDocumentResponse> responses = new ArrayList<>();

        for (PhotoUpload upload : uploads) {

            if (!submitted.add(upload.angle())) {
                throw new IllegalArgumentException(
                        "Duplicate vehicle photo angle: " + upload.angle());
            }

            validateImageSignature(upload.file());

            responses.add(vehiclePhotoService.submitPhoto(
                    vehicleId,
                    upload.angle(),
                    upload.file()
            ));
        }

        return ResponseEntity.status(HttpStatus.CREATED).body(responses);
    }

    private void addIfPresent(
            List<PhotoUpload> uploads,
            VehiclePhotoAngle angle,
            MultipartFile file) {

        if (isPresent(file)) {
            uploads.add(new PhotoUpload(angle, file));
        }
    }

    private boolean isPresent(MultipartFile file) {
        return file != null && !file.isEmpty();
    }

    private VehiclePhotoAngle parseAngle(String value) {

        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(
                    "Vehicle photo angle is required.");
        }

        return switch (value.trim().toLowerCase()) {
            case "front" -> VehiclePhotoAngle.FRONT;
            case "rear", "back" -> VehiclePhotoAngle.REAR;
            case "left" -> VehiclePhotoAngle.LEFT;
            case "right" -> VehiclePhotoAngle.RIGHT;
            case "side", "extra" -> VehiclePhotoAngle.SIDE;
            default -> throw new IllegalArgumentException(
                    "Unsupported vehicle photo angle: " + value);
        };
    }

    private void validateImageSignature(MultipartFile file) {

        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException(
                    "Vehicle photo cannot be empty.");
        }

        final byte[] bytes;

        try {
            bytes = file.getBytes();
        } catch (IOException exception) {
            throw new IllegalArgumentException(
                    "Unable to read vehicle photo.", exception);
        }

        boolean jpeg = bytes.length >= 3
                && (bytes[0] & 0xFF) == 0xFF
                && (bytes[1] & 0xFF) == 0xD8
                && (bytes[2] & 0xFF) == 0xFF;

        boolean png = bytes.length >= 8
                && (bytes[0] & 0xFF) == 0x89
                && bytes[1] == 0x50
                && bytes[2] == 0x4E
                && bytes[3] == 0x47
                && bytes[4] == 0x0D
                && bytes[5] == 0x0A
                && bytes[6] == 0x1A
                && bytes[7] == 0x0A;

        if (!jpeg && !png) {
            throw new IllegalArgumentException(
                    "Only valid JPEG and PNG images are accepted.");
        }
    }

    private record PhotoUpload(
            VehiclePhotoAngle angle,
            MultipartFile file) {
    }
}
