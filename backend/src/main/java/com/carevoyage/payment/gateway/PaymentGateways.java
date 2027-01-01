package com.carevoyage.payment.gateway;

import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.settings.SettingsService;
import com.carevoyage.payment.entity.PaymentProvider;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Comparator;
import java.util.List;
import java.util.Optional;

/** The connected payment companies and which of them may take a payment. */
@Component
@RequiredArgsConstructor
public class PaymentGateways {
    private static final String INR = "INR";

    private final List<PaymentGateway> connected;
    private final SettingsService settings;

    public List<PaymentGateway> connected() {
        return connected;
    }

    public Optional<PaymentGateway> find(PaymentProvider provider) {
        return connected.stream().filter(g -> g.provider() == provider).findFirst();
    }

    /** For everything that concerns an existing payment. It stays with the company that took it. */
    public PaymentGateway of(PaymentProvider provider) {
        return find(provider).orElseThrow(() -> ApiException.conflict("GATEWAY_NOT_CONNECTED", "The payment provider of this payment is not connected at the moment."));
    }

    /** The companies that may charge this currency, the preferred one first. */
    public List<PaymentGateway> eligible(String currency) {
        boolean stripeFirst = PaymentProvider.STRIPE.name().equals(settings.text("payments.international_gateway"));
        return connected.stream().filter(g -> accepts(g.provider(), currency)).sorted(Comparator.comparing(g -> (g.provider() == PaymentProvider.STRIPE) != stripeFirst)).toList();
    }

    /** INR stays with the company for India. Stripe takes part only after an administrator has confirmed that the account is approved. */
    public boolean accepts(PaymentProvider provider, String currency) {
        if (provider == PaymentProvider.STRIPE) {
            return !INR.equals(currency) && settings.flag("payments.stripe_enabled") && listed("payments.stripe_currencies", currency);
        }
        return INR.equals(currency) || listed("payments.razorpay_currencies", currency);
    }

    private boolean listed(String setting, String currency) {
        return List.of(settings.text(setting).split(",")).contains(currency);
    }
}
