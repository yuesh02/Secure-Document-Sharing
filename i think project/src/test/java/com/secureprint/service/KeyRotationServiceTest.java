package com.secureprint.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

import com.secureprint.entity.DocumentKey;
import com.secureprint.repository.DocumentKeyRepository;
import java.util.List;
import org.junit.jupiter.api.Test;

class KeyRotationServiceTest {
    @Test
    void rewrapsOnlyKeysNotOnCurrentVersion() {
        DocumentKeyRepository repository = mock(DocumentKeyRepository.class);
        CryptoService crypto = mock(CryptoService.class);
        DocumentKey current = mock(DocumentKey.class);
        DocumentKey old = mock(DocumentKey.class);
        when(repository.findAll()).thenReturn(List.of(current, old));
        when(crypto.currentKeyVersion()).thenReturn(2);
        when(current.getKeyVersion()).thenReturn(2);
        when(old.getKeyVersion()).thenReturn(1);
        when(old.getWrappedKey()).thenReturn(new byte[] {1});
        when(crypto.rewrapKey(new byte[] {1}, 1)).thenReturn(new byte[] {2});

        assertEquals(1, new KeyRotationService(repository, crypto).rewrapAll());
        verify(old).rewrap(new byte[] {2}, 2);
        verify(repository).saveAll(List.of(current, old));
        verify(current, never()).rewrap(any(), anyInt());
    }
}
