package com.secureprint.dto;
import java.util.UUID;
public record ReleasedDocument(UUID transactionId, byte[] bytes, int copies,String settings) {
    public ReleasedDocument(UUID transactionId, byte[] bytes) { this(transactionId, bytes, 1,com.secureprint.agent.PrintSettings.DEFAULT); }
}
