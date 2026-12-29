package com.secureprint.controller;

import com.secureprint.service.OperationsMonitor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@PreAuthorize("hasRole('ADMIN')")
public class OperationsController {
    private final OperationsMonitor monitor;
    public OperationsController(OperationsMonitor monitor) { this.monitor=monitor; }

    @GetMapping("/admin/operations")
    public OperationsMonitor.Health health() { return monitor.snapshot(); }
}
