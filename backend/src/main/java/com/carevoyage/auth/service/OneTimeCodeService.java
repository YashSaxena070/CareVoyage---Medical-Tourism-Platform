package com.carevoyage.auth.service;

import com.carevoyage.auth.entity.OneTimeCode;
import com.carevoyage.user.entity.User;

public interface OneTimeCodeService {
    void sendEmailVerification(User user);

    void sendPasswordReset(User user);

    /** New staff choose their own password with this code. */
    void sendInvitation(User user);

    /** Throws when the code is wrong, expired or was tried too often. */
    void consume(User user, OneTimeCode.Purpose purpose, String code);
}
