package com.secureprint.controller;

import com.secureprint.dto.*;
import com.secureprint.entity.PolicyAction;
import com.secureprint.service.AccessService;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/requests")
public class AccessController {
    @GetMapping("/{id}/document")
    @PreAuthorize("hasRole('PRINT_SHOP')")
    public ResponseEntity<byte[]> print(@AuthenticationPrincipal Long shopId, @PathVariable UUID id) {
        throw new org.springframework.security.access.AccessDeniedException("Printing requires a registered workstation");
    }
}
