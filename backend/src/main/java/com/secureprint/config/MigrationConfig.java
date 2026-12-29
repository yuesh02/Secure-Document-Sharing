package com.secureprint.config;

import java.util.stream.Stream;
import org.springframework.boot.flyway.autoconfigure.FlywayConfigurationCustomizer;
import org.springframework.context.annotation.*;

@Configuration
public class MigrationConfig {
    // Keep each installed baseline and history table. All future versions live in common.
    @Bean FlywayConfigurationCustomizer sharedUpgrades() {
        return config -> config.locations(Stream.concat(
            java.util.Arrays.stream(config.getLocations()).map(location -> location.getDescriptor()),
            Stream.of("classpath:db/common")).distinct().toArray(String[]::new));
    }
}
