package com.secureprint.agent;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.Base64;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

public final class JobSignature {
    private JobSignature() {}

    public static String sign(String secret, String id, String printer, long deadline, int copies,String settings, byte[] pdf) {
        try {
            var digest = MessageDigest.getInstance("SHA-256").digest(pdf);
            String content = id + "\n" + printer + "\n" + settings + "\n" + copies + "\n" + deadline + "\n" + Base64.getEncoder().encodeToString(digest);
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.US_ASCII), "HmacSHA256"));
            return Base64.getEncoder().encodeToString(mac.doFinal(content.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException(ex);
        }
    }
    public static boolean valid(String supplied, String expected) {
        return MessageDigest.isEqual(supplied.getBytes(StandardCharsets.US_ASCII), expected.getBytes(StandardCharsets.US_ASCII));
    }
}
