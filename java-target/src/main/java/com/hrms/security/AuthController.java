package com.hrms.security;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** HRMS_LOGIN form and the HRMS_MENU logout / change-password items. */
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService auth;

    public AuthController(AuthService auth) {
        this.auth = auth;
    }

    public record LoginRequest(String username, String password) {
    }

    public record ChangePasswordRequest(String currentPassword, String newPassword) {
    }

    @PostMapping("/login")
    public AuthService.LoginResult login(@RequestBody LoginRequest body, HttpServletRequest request) {
        return auth.login(body.username(), body.password(), request.getRemoteAddr());
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@AuthenticationPrincipal HrmsUser user) {
        auth.logout(user);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public AuthService.CurrentUser me(@AuthenticationPrincipal HrmsUser user) {
        return AuthService.CurrentUser.of(user);
    }

    @PostMapping("/change-password")
    public ResponseEntity<Void> changePassword(@AuthenticationPrincipal HrmsUser user, @RequestBody ChangePasswordRequest body) {
        auth.changePassword(user, body.currentPassword(), body.newPassword());
        return ResponseEntity.noContent().build();
    }
}
