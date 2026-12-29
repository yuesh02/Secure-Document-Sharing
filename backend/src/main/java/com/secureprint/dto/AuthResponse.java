package com.secureprint.dto;
public record AuthResponse(String token, long expiresInSeconds, String refreshToken) {
    public AuthResponse(String token, long expiresInSeconds) { this(token, expiresInSeconds, null); }
}

