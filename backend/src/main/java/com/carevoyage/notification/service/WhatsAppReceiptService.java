package com.carevoyage.notification.service;

/** What Meta reports back about WhatsApp messages. */
public interface WhatsAppReceiptService {
    /** Meta checks once that the address belongs to us. */
    String confirm(String verifyToken, String challenge);

    /** Refuses calls that Meta did not sign. */
    void receive(byte[] body, String signature);
}
