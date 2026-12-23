package com.carevoyage.hospital.service;

/** A photo with its type, ready to be sent to a browser. */
public record Photo(byte[] content, String contentType) {
}
