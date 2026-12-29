package com.secureprint.security;

import java.util.Base64;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public final class EnvironmentKeyProvider implements KeyProvider {
    private final java.util.Map<Integer,SecretKey> keys = new java.util.HashMap<>();
    private final int active;

    public EnvironmentKeyProvider(@Value("${app.master-key}") String encodedKey,
            @Value("${APP_KEY_VERSION:1}") int active, @Value("${APP_ADDITIONAL_KEYS:}") String additional) {
        this.active=active;
        install(1, encodedKey);
        if (!additional.isBlank()) for (String entry : additional.split(",")) {
            String[] pair=entry.split(":",2);
            if (pair.length!=2) throw new IllegalArgumentException("Expected version:base64 key");
            install(Integer.parseInt(pair[0]),pair[1]);
        }
        key(active);
    }

    private void install(int version,String encodedKey) {
        byte[] decoded = Base64.getDecoder().decode(encodedKey);
        if (java.util.Arrays.equals(decoded,new byte[32])) throw new IllegalArgumentException("Replace the example master key");
        if (decoded.length != 32) {
            throw new IllegalArgumentException("APP_MASTER_KEY must decode to 32 bytes");
        }
        if (version<1 || keys.putIfAbsent(version,new SecretKeySpec(decoded,"AES"))!=null) throw new IllegalArgumentException("Invalid or duplicate key version");
    }

    @Override
    public int currentVersion() {
        return active;
    }

    @Override
    public SecretKey currentKey() {
        return key(active);
    }

    @Override
    public SecretKey key(int version) {
        if (!keys.containsKey(version)) {
            throw new IllegalArgumentException("Unknown master-key version: " + version);
        }
        return keys.get(version);
    }
}
