package com.secureprint.security;

import javax.crypto.SecretKey;

/**
 * Supplies the key-encryption key used for envelope encryption.
 * A KMS or HSM adapter can implement this interface without changing document
 * encryption or persistence code.
 */
public interface KeyProvider {
    int currentVersion();

    SecretKey currentKey();

    SecretKey key(int version);
}
