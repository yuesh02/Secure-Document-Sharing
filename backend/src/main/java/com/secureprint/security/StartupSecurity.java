package com.secureprint.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.*;
import org.springframework.context.ApplicationContextInitializer;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;

/** Run before bean creation, database migrations, and CommandLineRunner seeders. */
public final class StartupSecurity implements ApplicationContextInitializer<ConfigurableApplicationContext> {
    // SHA-256 fingerprints of retired template and demo values. Never embed their plaintext.
    private static final Set<String> RETIRED = Set.of(
        "5d3a5c8245c006a1d567ca37af5436a88ecfdb0342d1055b3a33ae0c48773f1a",
        "82deb90249833313898cbc2ca846470b969c38b878ffe8f2ad3a6bda76364c2f",
        "aed84a12a86e0269068c980fd9aaff13c687563eb9571cbe16ef65ddf1794d6e",
        "f0be6c11c24c3580d87fe5ea949718073f00d1599730411a5166f53b6ac259aa",
        "c0bfb9e389c8b2231c441c45f437745475a70be8837c89df8cb013ad2cdebebe",
        "51643eac9777b63a7b268174d1fd4276daedec9bc9ea0bc6e5abf69047bc54f6");

    @Override public void initialize(ConfigurableApplicationContext context) {
        validate(context.getEnvironment());
    }

    static void validate(Environment env) {
        if (env.acceptsProfiles(Profiles.of("demo"))) throw invalid("demo profile");
        var profiles = Arrays.asList(env.getActiveProfiles());
        if (profiles.contains("local")) {
            if (profiles.size()!=1 || !"127.0.0.1".equals(env.getProperty("server.address")))
                throw invalid("local profile requires only local and server.address=127.0.0.1");
            return;
        }
        String otp = env.getProperty("SECUREPRINT_ADMIN_TOTP_HEX", "");
        if (!otp.matches("(?i)([a-f0-9]{2}){20,}")) throw invalid("SECUREPRINT_ADMIN_TOTP_HEX");
        if (!env.getProperty("app.admin-email","").matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+"))
            throw invalid("ADMIN_EMAIL");

        Set<String> used = new HashSet<>();
        checkBytes("SECUREPRINT_ADMIN_TOTP_HEX", HexFormat.of().parseHex(otp), used);
        for (String key : List.of("app.admin-password", "spring.datasource.password", "app.jwt.secret")) {
            String value = required(env, key);
            if (value.strip().length() < (key.equals("app.jwt.secret") ? 32 : 16)) throw invalid(key);
            checkBytes(key, value.getBytes(StandardCharsets.UTF_8), used);
        }
        checkKey("app.master-key", required(env,"app.master-key"), used);
        String extra = env.getProperty("APP_ADDITIONAL_KEYS", "");
        if (!extra.isBlank()) for (String entry : extra.split(",",-1)) {
            String[] pair = entry.split(":",2);
            if (pair.length!=2 || !pair[0].matches("[1-9][0-9]*")) throw invalid("APP_ADDITIONAL_KEYS");
            checkKey("APP_ADDITIONAL_KEYS", pair[1], used);
        }
        if (profiles.stream().anyMatch(Set.of("staging","production","prod")::contains)) {
            String origin = env.getProperty("SECUREPRINT_PORTAL_URL", "");
            if (profiles.size()!=1 || !origin.matches("https://[A-Za-z0-9.-]+(:[0-9]{1,5})?")
                    || !origin.equals(env.getProperty("app.cors-allowed-origin"))
                    || !env.getProperty("app.refresh-cookie-secure", Boolean.class, true)
                    || env.getProperty("app.swagger-enabled", Boolean.class, false))
                throw invalid("release HTTPS origin, cookie or profile");
        }
        String mail = env.getProperty("RESEND_API_KEY","");
        boolean smtp=!env.getProperty("spring.mail.host","").isBlank();
        boolean verify=env.getProperty("SECUREPRINT_VERIFY_EMAIL",Boolean.class,false);
        if(smtp || verify || !mail.isBlank()) {
            if(env.getProperty("SECUREPRINT_MAIL_FROM","").isBlank()) throw invalid("SECUREPRINT_MAIL_FROM");
            if(!env.getProperty("SECUREPRINT_PORTAL_URL","").startsWith("https://")) throw invalid("SECUREPRINT_PORTAL_URL");
        }
        if(smtp) {
            if(required(env,"spring.mail.username").isBlank()) throw invalid("spring.mail.username");
            String password=required(env,"spring.mail.password");
            if(password.length()<16) throw invalid("spring.mail.password");
            checkBytes("spring.mail.password",password.getBytes(StandardCharsets.UTF_8),used);
            for(String name:List.of("auth","starttls.enable","starttls.required","ssl.checkserveridentity"))
                if(!env.getProperty("spring.mail.properties.mail.smtp."+name,Boolean.class,false))
                    throw invalid("mail.smtp."+name);
        }
        if (!mail.isBlank() || (verify && !smtp)) {
            if (mail.strip().length()<16) throw invalid("RESEND_API_KEY");
            checkBytes("RESEND_API_KEY",mail.getBytes(StandardCharsets.UTF_8),used);
        }
    }

    private static String required(Environment env, String key) {
        try { return env.getProperty(key,""); }
        catch (IllegalArgumentException ex) { throw invalid(key); }
    }

    private static void checkKey(String name, String value, Set<String> used) {
        byte[] bytes;
        try { bytes = Base64.getDecoder().decode(value); }
        catch (IllegalArgumentException ex) { throw invalid(name); }
        if (bytes.length!=32) throw invalid(name);
        checkBytes(name, bytes, used);
    }

    private static void checkBytes(String name, byte[] bytes, Set<String> used) {
        String value = new String(bytes,StandardCharsets.ISO_8859_1);
        if (value.chars().distinct().count()<8 || value.matches("(?is)(.+)\\1+")
                || value.matches("(?is).*?(demo|example|placeholder|change[-_ ]?me|replace[-_ ]?(this|with|me)|your[-_ ](key|secret|password)).*"))
            throw invalid(name);
        String encoded = Base64.getEncoder().encodeToString(bytes);
        if (RETIRED.contains(hash(encoded)) || RETIRED.contains(hash(value))
                || !used.add(encoded)) throw invalid(name);
    }

    private static String hash(String text) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(text.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) { throw new IllegalStateException(ex); }
    }

    private static IllegalStateException invalid(String name) {
        return new IllegalStateException("Unsafe PrintShare configuration: check " + name);
    }
}
