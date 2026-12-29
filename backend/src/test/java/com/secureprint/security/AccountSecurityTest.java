package com.secureprint.security;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import com.secureprint.entity.*;
import java.time.*;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.util.ReflectionTestUtils;

class AccountSecurityTest {
    @Test void administratorCodeIsAcceptedOnlyOnce() {
        var db=mock(JdbcTemplate.class);
        var security=new AccountSecurity(db,null,null,null,Clock.fixed(Instant.ofEpochSecond(59),ZoneOffset.UTC));
        ReflectionTestUtils.setField(security,"mfa","3132333435363738393031323334353637383930");
        ReflectionTestUtils.setField(security,"adminEmail","admin@example.test");
        var admin=new User("Admin","admin@example.test","hash",Role.ADMIN,UserStatus.ACTIVE,Instant.EPOCH);
        ReflectionTestUtils.setField(admin,"id",3L);
        when(db.update(anyString(),eq(1L),eq(3L),eq(1L))).thenReturn(1,0);
        assertFalse(security.accepts(admin,null));
        assertTrue(security.accepts(admin,"287082"));
        assertFalse(security.accepts(admin,"287082"));
    }
}
