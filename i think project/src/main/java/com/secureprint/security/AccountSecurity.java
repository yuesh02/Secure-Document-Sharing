package com.secureprint.security;

import com.secureprint.entity.*;
import com.secureprint.exception.*;
import com.secureprint.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.net.URI;
import java.net.http.*;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.*;
import java.util.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

@Service
public class AccountSecurity {
    private final JdbcTemplate db;
    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final ObjectMapper json;
    @org.springframework.beans.factory.annotation.Autowired
    private org.springframework.beans.factory.ObjectProvider<org.springframework.mail.javamail.JavaMailSender> smtp;
    private final Clock clock;
    @Value("${RESEND_API_KEY:}") private String mailKey;
    @Value("${SECUREPRINT_MAIL_FROM:}") private String sender;
    @Value("${SECUREPRINT_PORTAL_URL:http://localhost:3000}") private String portal;
    @Value("${SECUREPRINT_VERIFY_EMAIL:false}") private boolean verifyEmail;
    @Value("${SECUREPRINT_ADMIN_TOTP_HEX:}") private String mfa;
    @Value("${app.admin-email:}") private String adminEmail;
    public AccountSecurity(JdbcTemplate db,UserRepository users,PasswordEncoder passwords,ObjectMapper json,Clock clock) {
        this.db=db;this.users=users;this.passwords=passwords;this.json=json;this.clock=clock;
    }
    @jakarta.annotation.PostConstruct
    void checkAdminMfa() {
        var log = org.slf4j.LoggerFactory.getLogger(AccountSecurity.class);
        if (mfa.isEmpty()) {
            log.warn("ADMIN MFA DISABLED: no SECUREPRINT_ADMIN_TOTP_HEX configured. Administrator login requires only a password.");
            return;
        }
        if (adminEmail.isBlank() || !mfa.matches("(?i)([0-9a-f]{2}){20,}"))
            throw new IllegalStateException("Admin MFA requires ADMIN_EMAIL and at least 20 whole bytes encoded as hex");
        log.info("Admin MFA enabled. Administrator login requires an authenticator code.");
    }

    public boolean accepts(User user,String code) {
        if(user.getRole()!=Role.ADMIN) return !verifyEmail || user.isEmailVerified();
        if(mfa.isEmpty()) return true;
        if(!user.getEmail().equalsIgnoreCase(adminEmail) || code==null || !code.matches("[0-9]{6}"))return false;
        long step=clock.instant().getEpochSecond()/30;
        for(long candidate=step-1;candidate<=step+1;candidate++){
            try {
                Mac mac=Mac.getInstance("HmacSHA1");
                mac.init(new SecretKeySpec(HexFormat.of().parseHex(mfa),"HmacSHA1"));
                byte[] bytes=mac.doFinal(ByteBuffer.allocate(8).putLong(candidate).array());
                int offset=bytes[19]&15;
                int value=ByteBuffer.wrap(bytes,offset,4).getInt() & Integer.MAX_VALUE;
                if(value%1000000==Integer.parseInt(code))
                    return db.update("UPDATE sp_users SET last_mfa_step=? WHERE id=? AND last_mfa_step<?",candidate,user.getId(),candidate)==1;
            }catch(GeneralSecurityException e){throw new IllegalStateException(e);}
        }
        return false;
    }
    public void onSignup(User u){if(verifyEmail)issue(u,"verify");}
    @Transactional
    public void request(String email,String purpose){
        if(mailKey.isBlank() && smtp.getIfAvailable()==null)throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE,"Email service is not configured");
        users.findByEmailIgnoreCase(email).filter(u->u.getStatus()!=UserStatus.DISABLED)
                .filter(u->!"verify".equals(purpose)||!u.isEmailVerified()).ifPresent(u->issue(u,purpose));
    }
    private byte[] digest(String token){
        try{return MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.US_ASCII));}
        catch(NoSuchAlgorithmException e){throw new IllegalStateException(e);}
    }
    private void issue(User u,String purpose){
        byte[] random=new byte[32];new SecureRandom().nextBytes(random);
        String token=Base64.getUrlEncoder().withoutPadding().encodeToString(random);
        db.update("INSERT INTO sp_account_links VALUES(?,?,?,CURRENT_TIMESTAMP + INTERVAL 20 MINUTE) ON DUPLICATE KEY UPDATE digest=VALUES(digest),expires_at=VALUES(expires_at)",u.getId(),purpose,digest(token));
        String url=portal+"/account/"+purpose+"#"+token;
        try{
            var server=smtp.getIfAvailable();
            if(server!=null) {
                var message=new org.springframework.mail.SimpleMailMessage();
                message.setFrom(sender);
                message.setTo(u.getEmail());
                message.setSubject("reset".equals(purpose)?"Reset your PrintShare password":"Verify your PrintShare email");
                message.setText("Open this link within 20 minutes:\n"+url);
                server.send(message);
                return;
            }
            var body=json.writeValueAsString(Map.of("from",sender,"to",List.of(u.getEmail()),"subject",
                    purpose.equals("reset")?"Reset your Secure Print password":"Verify your Secure Print email",
                    "text","Open this link within 20 minutes:\n"+url));
            var req=HttpRequest.newBuilder(URI.create("https://api.resend.com/emails")).timeout(Duration.ofSeconds(10))
                    .header("Authorization","Bearer "+mailKey).header("Content-Type","application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body)).build();
            var result=HttpClient.newHttpClient().send(req,HttpResponse.BodyHandlers.discarding());
            if(result.statusCode()/100!=2)throw new java.io.IOException("Delivery refused");
        }catch(Exception e){
            if(e instanceof InterruptedException)Thread.currentThread().interrupt();
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE,"Email delivery unavailable");
        }
    }
    @Transactional
    public void confirm(String token,String purpose,String password){
        byte[] hash=digest(token);
        var ids=db.queryForList("SELECT user_id FROM sp_account_links WHERE digest=? AND purpose=? AND expires_at>CURRENT_TIMESTAMP FOR UPDATE",Long.class,hash,purpose);
        if(ids.isEmpty())throw new PolicyViolationException(ErrorCode.VALIDATION_ERROR,"Expired or invalid account link");
        long id=ids.get(0);
        if("verify".equals(purpose))db.update("UPDATE sp_users SET email_verified=true WHERE id=?",id);
        else{
            db.update("UPDATE sp_users SET password_hash=?,session_version=session_version+1 WHERE id=?",passwords.encode(password),id);
            db.update("DELETE FROM sp_refresh_sessions WHERE user_id=?",id);
        }
        db.update("DELETE FROM sp_account_links WHERE digest=?",hash);
    }
}
