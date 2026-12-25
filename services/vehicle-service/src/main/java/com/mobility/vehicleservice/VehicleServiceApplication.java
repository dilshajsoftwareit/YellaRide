
package com.mobility.vehicleservice;

import java.util.TimeZone;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

import com.mobility.vehicleservice.config.Msg91Config;
import com.mobility.vehicleservice.config.VehicleDocumentStorageProperties;

@SpringBootApplication
@EnableConfigurationProperties({
        Msg91Config.class,
        VehicleDocumentStorageProperties.class
})
public class VehicleServiceApplication {

    public static void main(String[] args) {

        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));

        System.out.println("JAVA DEFAULT TIMEZONE: "
                + TimeZone.getDefault().getID());

        SpringApplication.run(
                VehicleServiceApplication.class, args);
    }
}
