package com.mobility.driverservice;

import static org.junit.jupiter.api.Assertions.*;

import java.util.Map;

import org.junit.jupiter.api.Test;

class ServiceInfoControllerTest {

    private final ServiceInfoController controller =
            new ServiceInfoController();

    @Test
    void infoReturnsExpectedServiceMetadata() {
        Map<String, String> response = controller.info();

        assertEquals(3, response.size());
        assertEquals("driver-service", response.get("service"));
        assertEquals("UP", response.get("status"));
        assertEquals("foundation", response.get("stage"));
    }
}
