package com.carevoyage.support;

import java.util.UUID;

/** A registered patient with their own browser. */
public record Person(Api api, String email, UUID patientId) {
}
