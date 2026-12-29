package com.secureprint.service;

import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Autowired;
import com.secureprint.security.KeyProvider;

@Service
public class CryptoService {
    private static final int IV_LENGTH = 12;
    private static final int TAG_BITS = 128;
    private final SecretKey masterKey;
    private final KeyProvider keyProvider;
    private final SecureRandom random = new SecureRandom();

    @Autowired
    public CryptoService(KeyProvider keyProvider) {
        this.keyProvider = keyProvider;
        this.masterKey = keyProvider.currentKey();
    }

    public CryptoService(@Value("${app.master-key}") String encodedMasterKey) {
        byte[] key = Base64.getDecoder().decode(encodedMasterKey);
        if (key.length != 32) throw new IllegalArgumentException("APP_MASTER_KEY must decode to 32 bytes");
        this.masterKey = new SecretKeySpec(key, "AES");
        this.keyProvider = null;
    }

    public SecretKey generateKey() {
        try {
            KeyGenerator generator = KeyGenerator.getInstance("AES");
            generator.init(256, random);
            return generator.generateKey();
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Unable to generate encryption key", ex);
        }
    }

    public byte[] wrapKey(SecretKey key) {
        return encrypt(key.getEncoded(), masterKey);
    }

    public SecretKey unwrapKey(byte[] wrappedKey) {
        return unwrapKey(wrappedKey, 1);
    }

    public SecretKey unwrapKey(byte[] wrappedKey, int version) {
        SecretKey wrappingKey = keyProvider == null ? masterKey : keyProvider.key(version);
        return new SecretKeySpec(decrypt(wrappedKey, wrappingKey), "AES");
    }

    public int currentKeyVersion() {
        return keyProvider == null ? 1 : keyProvider.currentVersion();
    }

    public byte[] rewrapKey(byte[] wrappedKey, int sourceVersion) {
        if (keyProvider == null) {
            if (sourceVersion != 1) {
                throw new IllegalArgumentException("Unknown master-key version: " + sourceVersion);
            }
            return wrappedKey.clone();
        }
        SecretKey source = keyProvider.key(sourceVersion);
        SecretKey documentKey = new SecretKeySpec(decrypt(wrappedKey, source), "AES");
        return encrypt(documentKey.getEncoded(), keyProvider.currentKey());
    }

    public byte[] protectCredential(String credential) {
        return encrypt(credential.getBytes(java.nio.charset.StandardCharsets.UTF_8), keyProvider == null ? masterKey : keyProvider.key(1));
    }

    public String unprotectCredential(byte[] protectedCredential) {
        return new String(decrypt(protectedCredential, keyProvider == null ? masterKey : keyProvider.key(1)), java.nio.charset.StandardCharsets.UTF_8);
    }

    public byte[] encrypt(byte[] plaintext, SecretKey key) {
        byte[] iv = new byte[IV_LENGTH];
        random.nextBytes(iv);
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
            return concat(iv, cipher.doFinal(plaintext));
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Unable to encrypt data", ex);
        }
    }

    public byte[] decrypt(byte[] blob, SecretKey key) {
        if (blob.length <= IV_LENGTH) throw new IllegalArgumentException("Encrypted blob is invalid");
        byte[] iv = Arrays.copyOf(blob, IV_LENGTH);
        byte[] ciphertext = Arrays.copyOfRange(blob, IV_LENGTH, blob.length);
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
            return cipher.doFinal(ciphertext);
        } catch (GeneralSecurityException ex) {
            throw new IllegalArgumentException("Encrypted data failed authentication", ex);
        }
    }

    private byte[] concat(byte[] left, byte[] right) {
        byte[] result = Arrays.copyOf(left, left.length + right.length);
        System.arraycopy(right, 0, result, left.length, right.length);
        return result;
    }
}
