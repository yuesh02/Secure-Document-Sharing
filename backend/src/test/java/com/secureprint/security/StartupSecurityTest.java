package com.secureprint.security;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.mock.env.MockEnvironment;
import static org.junit.jupiter.api.Assertions.*;

class StartupSecurityTest {
    private static byte[] random(int length) {
        byte[] data = new byte[length];
        new SecureRandom().nextBytes(data);
        return data;
    }

    private MockEnvironment configured() {
        return new MockEnvironment()
                .withProperty("SECUREPRINT_PORTAL_URL","https://portal.example.org")
                .withProperty("app.cors-allowed-origin","https://portal.example.org")
                .withProperty("app.admin-email","operator@example.org")
                .withProperty("app.admin-password",HexFormat.of().formatHex(random(24)))
                .withProperty("spring.datasource.password",HexFormat.of().formatHex(random(20)))
                .withProperty("app.jwt.secret",HexFormat.of().formatHex(random(32)))
                .withProperty("app.master-key",Base64.getEncoder().encodeToString(random(32)))
                .withProperty("SECUREPRINT_ADMIN_TOTP_HEX",HexFormat.of().formatHex(random(20)));
    }

    @ParameterizedTest
    @ValueSource(strings={"production","prod","staging","misspelt"})
    void strictProfiles(String profile) {
        var env=configured();
        env.setActiveProfiles(profile);
        StartupSecurity.validate(env);
        env.setProperty("SECUREPRINT_ADMIN_TOTP_HEX","");
        assertThrows(IllegalStateException.class,()->StartupSecurity.validate(env));
    }

    @ParameterizedTest
    @ValueSource(strings={"app.admin-email","app.admin-password","app.jwt.secret",
            "spring.datasource.password","app.master-key","SECUREPRINT_ADMIN_TOTP_HEX"})
    void defaultIsStrict(String key) {
        var env=configured();
        StartupSecurity.validate(env);
        env.setProperty(key,"");
        assertThrows(IllegalStateException.class,()->StartupSecurity.validate(env));
    }

    @Test void onlyExplicitLoopbackLocalCanSkipMfa() {
        var env=new MockEnvironment();
        env.setActiveProfiles("local");
        assertThrows(IllegalStateException.class,()->StartupSecurity.validate(env));
        env.setProperty("server.address","127.0.0.1");
        StartupSecurity.validate(env);
        env.setActiveProfiles("production","local");
        assertThrows(IllegalStateException.class,()->StartupSecurity.validate(env));
    }

    @ParameterizedTest
    @ValueSource(strings={"production","staging"})
    void releaseRequiresSecureMatchingOrigin(String profile) {
        var env=configured();
        env.setActiveProfiles(profile);
        env.setProperty("app.refresh-cookie-secure","false");
        assertThrows(IllegalStateException.class,()->StartupSecurity.validate(env));
        env.setProperty("app.refresh-cookie-secure","true");
        env.setProperty("SECUREPRINT_PORTAL_URL","http://portal.example.org");
        env.setProperty("app.cors-allowed-origin","http://portal.example.org");
        assertThrows(IllegalStateException.class,()->StartupSecurity.validate(env));
        env.setProperty("SECUREPRINT_PORTAL_URL","https://portal.example.org");
        assertThrows(IllegalStateException.class,()->StartupSecurity.validate(env));
    }

    @Test void demoCannotBeCombinedOrDefaulted() {
        var env=configured();
        env.setDefaultProfiles("demo");
        assertThrows(IllegalStateException.class,()->StartupSecurity.validate(env));
        env.setActiveProfiles("prod","demo");
        assertThrows(IllegalStateException.class,()->StartupSecurity.validate(env));
    }

    @ParameterizedTest
    @ValueSource(strings={"short","aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","Abcdef1234Abcdef1234",
            "replace-with-a-long-random-secret","demo-credential-that-is-long-enough"})
    void rejectWeakPasswordsWithoutEchoing(String password) {
        var env=configured().withProperty("app.admin-password",password);
        var error=assertThrows(IllegalStateException.class,()->StartupSecurity.validate(env));
        assertFalse(error.getMessage().contains(password));
    }

    @Test void rejectsReuseAndBadKeys() {
        var env=configured();
        env.setProperty("app.admin-password",env.getProperty("app.jwt.secret"));
        assertThrows(IllegalStateException.class,()->StartupSecurity.validate(env));
        for (String value : new String[]{"bad","00".repeat(20),"31323334353637383930".repeat(2)}) {
            assertThrows(IllegalStateException.class,()->StartupSecurity.validate(configured()
                    .withProperty("SECUREPRINT_ADMIN_TOTP_HEX",value)));
        }
        for (String value : new String[]{"bad",Base64.getEncoder().encodeToString(new byte[32])}) {
            assertThrows(IllegalStateException.class,()->StartupSecurity.validate(configured()
                    .withProperty("app.master-key",value)));
            assertThrows(IllegalStateException.class,()->StartupSecurity.validate(configured()
                    .withProperty("APP_ADDITIONAL_KEYS","2:"+value)));
        }
        assertThrows(IllegalStateException.class,()->StartupSecurity.validate(configured()
                .withProperty("SECUREPRINT_VERIFY_EMAIL","true")));
    }
}
