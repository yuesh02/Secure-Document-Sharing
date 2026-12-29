ALTER TABLE sp_users ADD email_verified BOOLEAN NOT NULL DEFAULT FALSE,
 ADD session_version INT NOT NULL DEFAULT 0, ADD last_mfa_step BIGINT NOT NULL DEFAULT -1;
CREATE TABLE sp_account_links (
 user_id BIGINT NOT NULL, purpose VARCHAR(8) NOT NULL, digest BINARY(32) NOT NULL UNIQUE,
 expires_at TIMESTAMP(6) NOT NULL, PRIMARY KEY(user_id,purpose),
 FOREIGN KEY(user_id) REFERENCES sp_users(id) ON DELETE CASCADE
);
