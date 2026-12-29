CREATE TABLE IF NOT EXISTS sp_operation_locks (actor_id BIGINT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS sp_retry_keys (
    actor_id BIGINT NOT NULL,
    operation VARCHAR(16) NOT NULL,
    retry_id CHAR(36) NOT NULL,
    fingerprint BINARY(32) NOT NULL,
    result_id CHAR(36) NOT NULL,
    created_at TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY(actor_id,operation,retry_id),
    INDEX retry_age(created_at)
);
CREATE TABLE IF NOT EXISTS sp_upload_intents (
    path VARCHAR(100) PRIMARY KEY,
    created_at TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP(6)
);
CREATE TABLE IF NOT EXISTS sp_rate_windows (
    bucket BINARY(32) PRIMARY KEY,
    expires_at TIMESTAMP(6) NOT NULL,
    hits INT NOT NULL
);
CREATE TABLE IF NOT EXISTS sp_erased_accounts (
    user_id BIGINT PRIMARY KEY,
    erased_at TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP(6)
);
