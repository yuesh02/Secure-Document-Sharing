CREATE TABLE sp_refresh_sessions (
    token_hash BINARY(32) PRIMARY KEY,
    user_id BIGINT NOT NULL,
    expires_at TIMESTAMP(6) NOT NULL,
    INDEX sp_refresh_expiry (expires_at),
    FOREIGN KEY (user_id) REFERENCES sp_users(id)
);
