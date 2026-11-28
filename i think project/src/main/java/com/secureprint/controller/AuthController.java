package com.secureprint.controller;
import com.secureprint.dto.*;
import com.secureprint.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestController @RequestMapping("/auth")
public class AuthController {
    private final AuthService auth;
    private final com.secureprint.security.RefreshSessions sessions;
    private final com.secureprint.security.JwtService jwt;
    public AuthController(AuthService auth, com.secureprint.security.RefreshSessions sessions, com.secureprint.security.JwtService jwt){
        this.auth=auth; this.sessions=sessions; this.jwt=jwt;
    }
    @org.springframework.beans.factory.annotation.Value("${app.refresh-cookie-secure:true}")
    private boolean secureCookie;

    private ResponseCookie cookie(String value,long seconds) {
        return ResponseCookie.from("secure_print_refresh",value).httpOnly(true).secure(secureCookie)
                .sameSite("Strict").path("/auth").maxAge(seconds).build();
    }
    private ResponseEntity<AuthResponse> session(AuthResponse issued) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header(HttpHeaders.SET_COOKIE,cookie(issued.refreshToken(),604800).toString())
                .body(new AuthResponse(issued.token(),issued.expiresInSeconds()));
    }
    @PostMapping(value="/refresh",headers="X-Session-Request=1")
    ResponseEntity<AuthResponse> refresh(@CookieValue(name="secure_print_refresh",defaultValue="") String token) {
        return session(sessions.rotate(token));
    }
    @PostMapping(value="/logout",headers="X-Session-Request=1")
    ResponseEntity<Void> logout(@CookieValue(name="secure_print_refresh",defaultValue="") String token) {
        sessions.revoke(token);
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE,cookie("",0).toString()).build();
    }
    @PostMapping("/sessions/revoke")
    @org.springframework.security.access.prepost.PreAuthorize("isAuthenticated()")
    ResponseEntity<Void> revokeAll(@org.springframework.security.core.annotation.AuthenticationPrincipal Long user) {
        sessions.revokeAll(user);
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE,cookie("",0).toString()).build();
    }
    @org.springframework.beans.factory.annotation.Value("${SECUREPRINT_PUBLIC_SIGNUP:true}") private boolean publicSignup;
    @PostMapping("/provision")
    @org.springframework.security.access.prepost.PreAuthorize("hasRole('ADMIN')")
    ResponseEntity<UserResponse> provision(@Valid @RequestBody SignupRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(auth.signup(request));
    }
    @PostMapping("/signup")
    ResponseEntity<UserResponse> signup(@Valid @RequestBody SignupRequest request) {
        if(!publicSignup) throw new org.springframework.security.access.AccessDeniedException("Registration is invitation only");
        return ResponseEntity.status(HttpStatus.CREATED).body(auth.signup(request));
    }
    @PostMapping("/login")
    ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request, jakarta.servlet.http.HttpServletRequest http) {
        var access = auth.login(request, http.getRemoteAddr());
        return session(sessions.start(Long.parseLong(jwt.parse(access.token()).getPayload().getSubject()), access));
    }
}


