package com.secureprint.security;

import com.secureprint.entity.*;
import java.time.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import java.lang.reflect.Field;

class JwtServiceTest {
    @Test void tokenContainsUserIdAndRole() throws Exception {
        JwtService service=new JwtService("12345678901234567890123456789012",Duration.ofHours(1));
        User user=new User("Alice","a@example.com","hash",Role.USER,UserStatus.ACTIVE,Instant.now());
        Field id=User.class.getDeclaredField("id"); id.setAccessible(true); id.set(user,42L);
        String token=service.issue(user);
        assertEquals("USER",service.parse(token).getClaim("role"));
    }
    @Test void wrongSignatureIsRejected() throws Exception {
        JwtService service=new JwtService("12345678901234567890123456789012",Duration.ofHours(1));
        JwtService other=new JwtService("abcdefghijklmnopqrstuvwxyz123456",Duration.ofHours(1));
        User user=new User("Alice","a@example.com","hash",Role.USER,UserStatus.ACTIVE,Instant.now());
        Field id=User.class.getDeclaredField("id"); id.setAccessible(true); id.set(user,42L);
        assertThrows(RuntimeException.class,()->other.parse(service.issue(user)));
    }

    // Sign the original wire format independently of the current JWT library.
    private String legacy(String issuer, String audience, long expiry, String algorithm) throws Exception {
        var base64 = java.util.Base64.getUrlEncoder().withoutPadding();
        var ascii = java.nio.charset.StandardCharsets.US_ASCII;
        var header = "{\"alg\":\"" + algorithm + "\"}";
        var body = """
                {"iss":"%s","aud":["%s"],"sub":"42","sv":5,"role":"USER","exp":%d}
                """.formatted(issuer, audience, expiry);
        var input = base64.encodeToString(header.getBytes(ascii)) + "." + base64.encodeToString(body.getBytes(ascii));
        var mac = javax.crypto.Mac.getInstance("HmacSHA256");
        mac.init(new javax.crypto.spec.SecretKeySpec("12345678901234567890123456789012".getBytes(ascii), "HmacSHA256"));
        return input + "." + base64.encodeToString(mac.doFinal(input.getBytes(ascii)));
    }

    @Test void keepsExistingSessionsAndRejectsInvalidClaims() throws Exception {
        var service = new JwtService("12345678901234567890123456789012", Duration.ofHours(1));
        var now = Instant.now().getEpochSecond();
        var valid = legacy("secure-print", "secure-print-portal", now + 300, "HS256");
        assertEquals("42", service.parse(valid).getSubject());
        assertEquals(5L, service.parse(valid).getClaim("sv"));
        for (var token : java.util.List.of(
                legacy("other", "secure-print-portal", now + 300, "HS256"),
                legacy("secure-print", "other", now + 300, "HS256"),
                legacy("secure-print", "secure-print-portal", now - 1, "HS256"),
                legacy("secure-print", "secure-print-portal", now + 300, "HS512")))
            assertThrows(IllegalArgumentException.class, () -> service.parse(token));
    }
}
