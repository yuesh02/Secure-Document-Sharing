package com.secureprint.service;

public interface BlobStorage {
    String store(byte[] encrypted);
    byte[] read(String path);
    void delete(String path);
}
