package com.secureprint.security;

import com.secureprint.entity.Role;
import com.secureprint.entity.User;
import java.time.*;
import java.util.HexFormat;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.util.ReflectionTestUtils;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AdminMfaTest {
    @Test void configuredMfaRequiresAnUnusedCode() {
        var db = mock(JdbcTemplate.class);
        var admin = mock(User.class);
        when(admin.getRole()).thenReturn(Role.ADMIN);
        when(admin.getId()).thenReturn(1L);
        when(admin.getEmail()).thenReturn("admin@example.test");
        // Public RFC 6238 SHA-1 test vector at 59 seconds, truncated to six digits.
        var security = new AccountSecurity(db,null,null,null,Clock.fixed(Instant.ofEpochSecond(59), ZoneOffset.UTC));
        ReflectionTestUtils.setField(security,"adminEmail",admin.getEmail());
        ReflectionTestUtils.setField(security,"mfa",HexFormat.of().formatHex("12345678901234567890".getBytes(java.nio.charset.StandardCharsets.US_ASCII)));
        security.checkAdminMfa();
        assertFalse(security.accepts(admin,null));
        assertFalse(security.accepts(admin,""));
        assertFalse(security.accepts(admin,"000000"));
        when(db.update(anyString(),eq(1L),eq(1L),eq(1L))).thenReturn(1,0);
        assertTrue(security.accepts(admin,"287082"));
        assertFalse(security.accepts(admin,"287082"));
        ReflectionTestUtils.setField(security,"mfa"," ");
        assertThrows(IllegalStateException.class,security::checkAdminMfa);
    }
}
