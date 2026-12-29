package com.secureprint.controller;

import com.secureprint.security.AccountSecurity;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/auth/account")
public class AccountController {
    private final AccountSecurity accounts;
    public AccountController(AccountSecurity accounts){this.accounts=accounts;}
    public record EmailInput(@Email @NotBlank String email){}
    public record Verify(@NotBlank @Pattern(regexp="[A-Za-z0-9_-]{43}") String token){}
    public record Reset(@NotBlank @Pattern(regexp="[A-Za-z0-9_-]{43}") String token,@NotBlank @Size(min=8,max=72) String password){}
    @PostMapping("/verify/request") public void sendVerify(@Valid @RequestBody EmailInput r){accounts.request(r.email(),"verify");}
    @PostMapping("/reset/request") public void sendReset(@Valid @RequestBody EmailInput r){accounts.request(r.email(),"reset");}
    @PostMapping("/verify") public void verify(@Valid @RequestBody Verify r){accounts.confirm(r.token(),"verify",null);}
    @PostMapping("/reset") public void reset(@Valid @RequestBody Reset r){accounts.confirm(r.token(),"reset",r.password());}
}

