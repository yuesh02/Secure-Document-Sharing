package com.secureprint.controller;

import com.secureprint.service.DeviceJobs;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
public class DeviceController {
    private final DeviceJobs jobs;
    public DeviceController(DeviceJobs jobs){this.jobs=jobs;}
    public record Registration(@Positive long shopId,@NotBlank @Size(max=255) String printer){}
    public record Dispatch(@NotNull UUID device){}
    public record Result(@NotNull Boolean submitted){}
    @PostMapping("/admin/print-devices") @PreAuthorize("hasRole('ADMIN')")
    public DeviceJobs.Enrollment register(@Valid @RequestBody Registration r){return jobs.register(r.shopId(),r.printer());}
    @DeleteMapping("/admin/print-devices/{id}") @PreAuthorize("hasRole('ADMIN')")
    public void revoke(@PathVariable UUID id){jobs.revoke(id);}
    @GetMapping("/shop/devices") @PreAuthorize("hasRole('PRINT_SHOP')")
    public List<DeviceJobs.Device> devices(@AuthenticationPrincipal Long shop){return jobs.devices(shop);}
    @GetMapping("/admin/device-jobs/review") @PreAuthorize("hasRole('ADMIN')")
    public List<DeviceJobs.Review> review(){return jobs.awaitingReview();}

    public record Resolution(@NotNull Boolean reissue,@NotBlank @Size(max=500) String reason){}
    @PostMapping("/admin/device-jobs/{id}/resolve") @PreAuthorize("hasRole('ADMIN')")
    public void resolve(@AuthenticationPrincipal Long admin,@PathVariable UUID id,@Valid @RequestBody Resolution r){
        jobs.reconcile(admin,id,r.reissue(),r.reason());
    }
    @GetMapping("/shop/device-jobs") @PreAuthorize("hasRole('PRINT_SHOP')")
    public List<DeviceJobs.Job> recent(@AuthenticationPrincipal Long shop,
            @RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size){
        return jobs.recent(shop,Math.max(0,page),Math.max(1,Math.min(size,100)));
    }
    @PostMapping("/requests/{id}/dispatch") @PreAuthorize("hasRole('PRINT_SHOP')")
    public DeviceJobs.Job dispatch(@AuthenticationPrincipal Long shop,@PathVariable UUID id,@Valid @RequestBody Dispatch r){return jobs.queue(shop,id,r.device());}
    public record Pairing(@NotBlank @Pattern(regexp="[a-fA-F0-9]{16}") String code,@NotBlank @Size(max=255) String printer) {}
    public record Status(@NotBlank @Size(max=255) String printer,@NotNull com.secureprint.agent.PrinterProfile profile) {}
    @PostMapping("/agent/pair")
    public ResponseEntity<DeviceJobs.Credential> pair(@Valid @RequestBody Pairing input){
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(jobs.pair(input.code(),input.printer()));
    }
    @PostMapping("/agent/status")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void status(@RequestHeader("X-Device-Secret") String secret,@Valid @RequestBody Status input){
        jobs.status(secret,input.printer(),input.profile());
    }
    @PostMapping("/agent/claim")
    public ResponseEntity<byte[]> claim(@RequestHeader("X-Device-Secret") String secret){
        var p=jobs.claim(secret);
        if(p==null)return ResponseEntity.noContent().build();
        long deadline=java.time.Instant.now().plusSeconds(60).getEpochSecond();
        String signature=com.secureprint.agent.JobSignature.sign(secret,p.id(),p.printer(),deadline,p.pdf().copies(),p.pdf().settings(),p.pdf().bytes());
        return ResponseEntity.ok().header("X-Job-Settings",p.pdf().settings()).header("X-Job-Copies",Integer.toString(p.pdf().copies())).header("X-Job-Deadline",Long.toString(deadline)).header("X-Job-Signature",signature).cacheControl(CacheControl.noStore()).contentType(MediaType.APPLICATION_PDF)
                .header("X-Job-Id",p.id()).header("X-Printer-B64",Base64.getEncoder().encodeToString(p.printer().getBytes(java.nio.charset.StandardCharsets.UTF_8))).body(p.pdf().bytes());
    }
    @PostMapping("/agent/jobs/{id}/result")
    public void result(@RequestHeader("X-Device-Secret") String secret,@PathVariable UUID id,@Valid @RequestBody Result result){jobs.finish(secret,id,result.submitted());}
}
