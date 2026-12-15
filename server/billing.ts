/**
 * Stripe subscription plug-in.
 *
 * This beta never charges. Checkout stays disabled unless STRIPE_ENABLED=true
 * and both STRIPE_SECRET_KEY and STRIPE_PRICE_ID are set. Even then, wire the
 * real Checkout Session here before turning it on. Do not send card numbers
 * to this server.
 */
export type BillingStatus = {
  enabled: false;
  provider: "stripe";
  mode: "disabled";
  priceLabel: "£14.99";
  interval: "month";
  note: string;
};

export function billingStatus(): BillingStatus {
  const configured = Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID);
  return {
    enabled: false,
    provider: "stripe",
    mode: "disabled",
    priceLabel: "£14.99",
    interval: "month",
    note: configured
      ? "Stripe keys are present, but checkout stays off until STRIPE_ENABLED=true and the Checkout Session call in server/billing.ts is implemented."
      : "Placeholder plan only. Add STRIPE_SECRET_KEY and STRIPE_PRICE_ID, then implement startCheckout() before a public launch. Nothing is charged.",
  };
}

export async function startCheckout(_userId: string): Promise<{ enabled: false; reason: string }> {
  return {
    enabled: false,
    reason: "Stripe is disabled in this beta. Membership is recorded as a placeholder and no payment is taken.",
  };
}
