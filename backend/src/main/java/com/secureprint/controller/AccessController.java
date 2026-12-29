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
    private final AccessService access;
    public AccessController(AccessService access){this.access=access;}
    @PostMapping("/preview")
    @PreAuthorize("hasRole('PRINT_SHOP')")
    public ResponseEntity<byte[]> preview(@AuthenticationPrincipal Long shop,@Valid @RequestBody TokenRequest token) throws java.io.IOException {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.IMAGE_PNG).body(access.shopPreview(shop,token.token()));
    }

    @GetMapping("/{id}/document")
    @PreAuthorize("hasRole('PRINT_SHOP')")
    public ResponseEntity<byte[]> print(@AuthenticationPrincipal Long shopId, @PathVariable UUID id) {
        throw new org.springframework.security.access.AccessDeniedException("Printing requires a registered workstation");
    }
}
