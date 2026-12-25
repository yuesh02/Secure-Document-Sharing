package com.secureprint.config;

import com.secureprint.service.KeyRotationService;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.*;

@Configuration
public class RotationConfig {
    @Bean
    @ConditionalOnProperty(name="PRINTSHARE_REWRAP_ON_START",havingValue="true")
    ApplicationRunner rotateDocumentKeys(KeyRotationService service) {
        return args -> service.rewrapAll();
    }
}
