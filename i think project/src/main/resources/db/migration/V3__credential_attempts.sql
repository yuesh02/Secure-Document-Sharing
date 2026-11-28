CREATE TABLE credential_attempts (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    subject_key VARCHAR(320) NOT NULL,
    ip_address VARCHAR(64) NOT NULL,
    endpoint VARCHAR(120) NOT NULL,
    failure_count INT NOT NULL,
    locked_until TIMESTAMP(6) NULL,
    updated_at TIMESTAMP(6) NOT NULL,
    CONSTRAINT uq_credential_attempt UNIQUE (subject_key, ip_address, endpoint)
);

CREATE INDEX idx_credential_attempt_lock ON credential_attempts(locked_until);
