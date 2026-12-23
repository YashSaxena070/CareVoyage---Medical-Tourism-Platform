package com.carevoyage.notification.service;

import org.springframework.context.MessageSourceResolvable;
import org.springframework.context.support.DefaultMessageSourceResolvable;

/** The name of an enum value in the language of the reader, as a placeholder of a notification. */
public final class LocalizedName {

    private LocalizedName() {
    }

    public static MessageSourceResolvable of(Enum<?> value) {
        return new DefaultMessageSourceResolvable(value.getDeclaringClass().getSimpleName() + "." + value.name());
    }
}
