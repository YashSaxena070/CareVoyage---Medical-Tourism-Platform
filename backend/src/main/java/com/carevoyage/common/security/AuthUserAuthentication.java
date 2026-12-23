package com.carevoyage.common.security;

import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;

public class AuthUserAuthentication extends AbstractAuthenticationToken {
    private final AuthUser user;
    private final Jwt token;

    public AuthUserAuthentication(AuthUser user, Jwt token) {
        super(authorities(user));
        this.user = user;
        this.token = token;
        setAuthenticated(true);
    }

    private static Collection<GrantedAuthority> authorities(AuthUser user) {
        List<GrantedAuthority> authorities = new ArrayList<>();
        authorities.add(new SimpleGrantedAuthority("ROLE_" + user.role().name()));
        user.permissions().forEach(p -> authorities.add(new SimpleGrantedAuthority(p)));
        return authorities;
    }

    @Override
    public Object getCredentials() {
        return token.getTokenValue();
    }

    @Override
    public AuthUser getPrincipal() {
        return user;
    }
}
