package com.secureprint.security;

import com.nimbusds.jose.*;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jose.crypto.MACVerifier;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.secureprint.entity.User;
import java.nio.charset.StandardCharsets;
import java.text.ParseException;
import java.time.Duration;
import java.util.Date;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class JwtService {
    private static final String ISSUER = "secure-print";
    private static final String AUDIENCE = "secure-print-portal";
    private final byte[] key;
    private final Duration lifetime;

    public JwtService(@Value("${app.jwt.secret}") String secret, @Value("${app.jwt.lifetime}") Duration lifetime) {
        this.key = secret.getBytes(StandardCharsets.UTF_8);
        if (key.length < 32 || "replace-with-a-long-random-secret".equals(secret))
            throw new IllegalArgumentException("Configure a private JWT secret of at least 32 bytes");
        this.lifetime = lifetime;
    }

    public String issue(User user) {
        var now = new Date();
        var claims = new JWTClaimsSet.Builder().issuer(ISSUER).audience(AUDIENCE)
                .subject(user.getId().toString()).claim("sv", user.getSessionVersion())
                .claim("role", user.getRole().name()).issueTime(now)
                .expirationTime(Date.from(now.toInstant().plus(lifetime))).build();
        var token = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), claims);
        try {
            token.sign(new MACSigner(key));
            return token.serialize();
        } catch (JOSEException e) {
            throw new IllegalStateException("Token signing failed", e);
        }
    }

    public JWTClaimsSet parse(String value) {
        try {
            var token = SignedJWT.parse(value);
            if (!JWSAlgorithm.HS256.equals(token.getHeader().getAlgorithm()) || !token.verify(new MACVerifier(key)))
                throw new IllegalArgumentException("Invalid token");
            var claims = token.getJWTClaimsSet();
            var now = new Date();
            if (!ISSUER.equals(claims.getIssuer()) || !claims.getAudience().contains(AUDIENCE)
                    || claims.getExpirationTime() == null || !claims.getExpirationTime().after(now)
                    || (claims.getNotBeforeTime() != null && claims.getNotBeforeTime().after(now))
                    || claims.getSubject() == null || !(claims.getClaim("sv") instanceof Long))
                throw new IllegalArgumentException("Invalid claims");
            return claims;
        } catch (ParseException | JOSEException e) {
            throw new IllegalArgumentException("Invalid token", e);
        }
    }

    public long lifetimeSeconds() { return lifetime.toSeconds(); }
}
