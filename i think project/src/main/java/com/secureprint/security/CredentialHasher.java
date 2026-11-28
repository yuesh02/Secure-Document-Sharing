package com.secureprint.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

public final class CredentialHasher {
    private CredentialHasher() {}

    public static byte[] hash(String credential) {
        try {
            return MessageDigest.getInstance("SHA-256")
                    .digest(credential.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 is unavailable", ex);
        }
    }

    public static boolean matches(String credential, byte[] expectedHash) {
        return expectedHash != null
                && MessageDigest.isEqual(hash(credential), expectedHash);
    }
}
