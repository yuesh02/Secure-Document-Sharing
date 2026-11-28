package com.secureprint.security;

import static org.junit.jupiter.api.Assertions.*;

import java.util.Arrays;
import org.junit.jupiter.api.Test;

class CredentialHasherTest {
    @Test
    void hashesAreFixedLengthAndMatchingIsConstantTimeApi() {
        byte[] hash = CredentialHasher.hash("credential");
        assertEquals(32, hash.length);
        assertTrue(CredentialHasher.matches("credential", hash));
        assertFalse(CredentialHasher.matches("different", hash));
        assertTrue(Arrays.equals(hash, CredentialHasher.hash("credential")));
    }
}
