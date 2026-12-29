CREATE TABLE sp_print_devices (
 id CHAR(36) PRIMARY KEY, shop_id BIGINT NOT NULL, printer VARCHAR(255) NOT NULL,
 secret_hash BINARY(32) NOT NULL UNIQUE, FOREIGN KEY (shop_id) REFERENCES sp_users(id)
);
CREATE TABLE sp_device_jobs (
 id CHAR(36) PRIMARY KEY, request_id BINARY(16) NOT NULL UNIQUE, device_id CHAR(36) NOT NULL,
 state VARCHAR(20) NOT NULL, expires_at TIMESTAMP(6) NOT NULL, updated_at TIMESTAMP(6) NOT NULL,
 FOREIGN KEY (device_id) REFERENCES sp_print_devices(id),
 FOREIGN KEY (request_id) REFERENCES sp_action_requests(id) ON DELETE CASCADE
);
