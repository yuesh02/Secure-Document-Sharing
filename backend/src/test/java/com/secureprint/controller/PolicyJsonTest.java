package com.secureprint.controller;

import com.secureprint.dto.PolicyRequest;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;
import static org.junit.jupiter.api.Assertions.*;

class PolicyJsonTest {
    @Test void previewIsPrivateUnlessExplicitlyAllowed() {
        var mapper = new ObjectMapper();
        for (var suffix : new String[]{"", ",\"shopPreview\":null", ",\"shopPreview\":false", ",\"shopPreview\":true"}) {
            var request = mapper.readValue("""
                    {"allowedActions":["PRINT"],"maxPrintCount":2,"expiryMinutes":15%s}
                    """.formatted(suffix), PolicyRequest.class);
            assertEquals(suffix.endsWith("true"), request.shopPreview());
        }
    }
}
