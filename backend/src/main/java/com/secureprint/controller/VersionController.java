package com.secureprint.controller;

import com.secureprint.dto.VersionResponse;
import com.secureprint.service.VersionService;
import java.util.*;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/documents")
@PreAuthorize("hasRole('USER')")
public class VersionController {
    private final VersionService versions;
    public VersionController(VersionService versions) { this.versions=versions; }
    @GetMapping("/{id}/versions/{versionId}/pages/{number}")
    public ResponseEntity<byte[]> page(@AuthenticationPrincipal Long ownerId, @PathVariable UUID id,
                                       @PathVariable UUID versionId, @PathVariable int number) {
        var page = versions.page(ownerId, id, versionId, number);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header("X-Page-Count", Integer.toString(page.pages()))
                .contentType(MediaType.IMAGE_PNG).body(page.bytes());
    }

    @GetMapping("/{id}/versions")
    public List<VersionResponse> versions(@AuthenticationPrincipal Long ownerId, @PathVariable UUID id) {
        return versions.versions(ownerId, id);
    }
    @GetMapping("/{id}/versions/{versionId}/content")
    public ResponseEntity<byte[]> content(@AuthenticationPrincipal Long ownerId, @PathVariable UUID id, @PathVariable UUID versionId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"document.pdf\"")
                .contentType(MediaType.APPLICATION_PDF).body(versions.content(ownerId, id, versionId));
    }
}
