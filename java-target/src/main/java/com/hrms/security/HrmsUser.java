package com.hrms.security;

import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.util.Collection;
import java.util.List;

/** Authenticated employee; authorities are {@code MODULE:ACTION} strings from {@link Permissions}. */
public record HrmsUser(long empId, String email, String displayName, int gradeId, long sessionId, List<String> permissions) {

    public Collection<? extends GrantedAuthority> authorities() {
        return permissions.stream().map(SimpleGrantedAuthority::new).toList();
    }

    public boolean can(String module, String action) {
        return permissions.contains(module + ":" + action);
    }
}
