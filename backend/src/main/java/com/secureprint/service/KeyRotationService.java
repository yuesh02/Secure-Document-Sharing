package com.secureprint.service;

import com.secureprint.entity.DocumentKey;
import com.secureprint.repository.DocumentKeyRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class KeyRotationService {
    private final DocumentKeyRepository keys;
    private final CryptoService crypto;

    public KeyRotationService(DocumentKeyRepository keys, CryptoService crypto) {
        this.keys = keys;
        this.crypto = crypto;
    }

    @Transactional
    public int rewrapAll() {
        int targetVersion = crypto.currentKeyVersion();
        int changed = 0;
        List<DocumentKey> all = keys.findAll();
        for (DocumentKey key : all) {
            if (key.getKeyVersion() != targetVersion) {
                key.rewrap(crypto.rewrapKey(key.getWrappedKey(), key.getKeyVersion()), targetVersion);
                changed++;
            }
        }
        if (changed > 0) {
            keys.saveAll(all);
        }
        return changed;
    }
}
