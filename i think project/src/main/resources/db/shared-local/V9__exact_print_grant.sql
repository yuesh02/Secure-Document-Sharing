CREATE TABLE sp_exact_print_grants (
 policy_id BINARY(16) PRIMARY KEY, device_id CHAR(36) NOT NULL,
 version_id BINARY(16) NOT NULL, content_digest BINARY(32) NOT NULL,
 copies INT NOT NULL CHECK(copies BETWEEN 1 AND 999),
 FOREIGN KEY(policy_id) REFERENCES sp_access_policies(id) ON DELETE CASCADE,
 FOREIGN KEY(device_id) REFERENCES sp_print_devices(id)
);
