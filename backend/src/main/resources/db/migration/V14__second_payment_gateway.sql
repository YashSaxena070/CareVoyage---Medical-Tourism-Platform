-- Stripe works next to Razorpay. Both fill the same tables, so invoices, refunds and reports need no second way.
ALTER TABLE payments
    DROP CONSTRAINT payments_provider_check,
    ADD CONSTRAINT payments_provider_check CHECK (provider IN ('RAZORPAY', 'STRIPE', 'SANDBOX', 'OFFLINE')),
    ALTER COLUMN provider_order_id TYPE varchar(255),
    ALTER COLUMN provider_payment_id TYPE varchar(255),
    ADD COLUMN checkout_url text,
    ADD COLUMN idempotency_key varchar(80);
-- The same request sent twice leads to the same payment
CREATE UNIQUE INDEX uq_payments_idempotency_key ON payments (patient_id, idempotency_key);
ALTER TABLE refunds ALTER COLUMN provider_refund_id TYPE varchar(255);
ALTER TABLE payment_webhook_events ALTER COLUMN event_id TYPE varchar(255);

ALTER TABLE invoices
    DROP CONSTRAINT invoices_invoice_type_check,
    ADD CONSTRAINT invoices_invoice_type_check CHECK (invoice_type IN ('AGENCY_SERVICE', 'HOSPITAL', 'TRAVEL', 'ACCOMMODATION', 'CONSULTATION', 'OTHER'));

-- Settings that accept certain values only
ALTER TABLE system_settings ADD COLUMN pattern varchar(200);
INSERT INTO system_settings (setting_key, value, value_type, description, pattern) VALUES
    ('payments.stripe_enabled', 'false', 'BOOLEAN', 'Stripe may take payments. Switch it on only after Stripe has approved the account, the business category and the currencies', NULL),
    ('payments.stripe_currencies', 'USD,EUR,GBP', 'STRING', 'Currencies the Stripe account may charge, separated by commas. Payments in INR always stay with Razorpay', '(USD|GBP|EUR|CAD|AUD|AED|SAR)(,(USD|GBP|EUR|CAD|AUD|AED|SAR))*'),
    ('payments.razorpay_currencies', 'USD,GBP,EUR,CAD,AUD,AED,SAR', 'STRING', 'Foreign currencies Razorpay may charge, separated by commas. Write INR if international payments are not active on the Razorpay account', '(INR|USD|GBP|EUR|CAD|AUD|AED|SAR)(,(INR|USD|GBP|EUR|CAD|AUD|AED|SAR))*'),
    ('payments.international_gateway', 'STRIPE', 'STRING', 'STRIPE or RAZORPAY. This one is offered first when both can charge the currency, the other one steps in if it does not answer', 'STRIPE|RAZORPAY');
