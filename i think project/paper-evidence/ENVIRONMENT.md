# Experiment environment

Captured on 2026-11-17 before the planned real-run evidence phase.

- OS: Microsoft Windows 11 Home Single Language
- CPU: AMD Ryzen 7 7735HS with Radeon Graphics
- RAM reported by WMI: 13.31 GB
- JVM: Java 21.0.7 (2025-04-15 LTS)
- MySQL client/server: MySQL Community Server 9.4.0
- Docker: not installed (`docker` command unavailable)
- Project target: Java 17

MySQL 9.4 is not the requested production MySQL 8 version. It is suitable for
local smoke checks only; Testcontainers/MySQL-8 concurrency evidence cannot be
claimed until Docker and MySQL 8 are available.
