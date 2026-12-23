package com.carevoyage;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class CareVoyageApplication {
    public static void main(String[] args) {
        SpringApplication.run(CareVoyageApplication.class, args);
    }
}
