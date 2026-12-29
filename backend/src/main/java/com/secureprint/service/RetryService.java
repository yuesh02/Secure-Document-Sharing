package com.secureprint.service;

import com.secureprint.dto.*;
import com.secureprint.exception.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;


@Service
public class RetryService {
    private final JdbcTemplate db;
    private final DocumentService documents;
    private final RequestService requests;
    public RetryService(JdbcTemplate db,DocumentService documents,RequestService requests) {
        this.db=db; this.documents=documents; this.requests=requests;
    }

    @Transactional
    public DocumentResponse upload(Long owner,UUID key,MultipartFile file) throws java.io.IOException {
        if(key==null) return documents.upload(owner,file);
        var hash=digest();
        hash.update((file.getOriginalFilename()+"\0"+file.getContentType()+"\0").getBytes(java.nio.charset.StandardCharsets.UTF_8));
        try(var input=new java.security.DigestInputStream(file.getInputStream(),hash)){
            input.transferTo(java.io.OutputStream.nullOutputStream());
        }
        byte[] fingerprint=hash.digest();
        UUID id=lookup(owner,"UPLOAD",key,fingerprint);
        if(id!=null) return documents.get(owner,id);
        var response=documents.upload(owner,file);
        save(owner,"UPLOAD",key,fingerprint,response.id());
        return response;
    }

    @Transactional
    public ActionRequestResponse create(Long shop,UUID key,CreateRequest input) {
        if(key==null) return requests.create(shop,input);
        byte[] fingerprint=digest().digest(input.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8));
        UUID id=lookup(shop,"REQUEST",key,fingerprint);
        if(id!=null) return requests.get(shop,id);
        var response=requests.create(shop,input);
        save(shop,"REQUEST",key,fingerprint,response.id());
        return response;
    }

    private UUID lookup(long actor,String operation,UUID key,byte[] fingerprint) {
        db.update("INSERT INTO sp_operation_locks(actor_id) VALUES(?) ON DUPLICATE KEY UPDATE actor_id=actor_id",actor);
        // The upsert holds an exclusive owner lock until this transaction finishes.
        return db.query("""
            SELECT fingerprint,result_id FROM sp_retry_keys
            WHERE actor_id=? AND operation=? AND retry_id=?
            """,(rs,n)->{
                if(!Arrays.equals(fingerprint,rs.getBytes(1))) throw new ConflictException("Retry key used for different input");
                return UUID.fromString(rs.getString(2));
            },actor,operation,key.toString()).stream().findFirst().orElse(null);
    }

    private void save(long actor,String operation,UUID key,byte[] fingerprint,UUID id) {
        db.update("INSERT INTO sp_retry_keys(actor_id,operation,retry_id,fingerprint,result_id) VALUES(?,?,?,?,?)",
                actor,operation,key.toString(),fingerprint,id.toString());
    }

    private static java.security.MessageDigest digest() {
        try { return java.security.MessageDigest.getInstance("SHA-256"); }
        catch(java.security.NoSuchAlgorithmException ex) { throw new IllegalStateException(ex); }
    }
}
