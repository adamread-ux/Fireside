/**
 * Stripe subscription plug-in.
 *
 * This beta never charges. Checkout stays disabled unless STRIPE_ENABLED=true
 * and both STRIPE_SECRET_KEY and STRIPE_PRICE_ID are set. Even then, wire the
 * real Checkout Session here before turning it on. Do not send card numbers
 * to this server.
 */
import { flag } from "./settings.ts";

export type BillingStatus = {
  enabled: false;
  provider: "stripe";
  mode: "disabled";
  live: false;
  priceLabel: "£14.99";
  interval: "month";
  freeLaunch: boolean;
  foundingOffer: boolean;
  note: string;
};

export function billingStatus(): BillingStatus {
  const configured = Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID);
  const freeLaunch = flag("free_launch", true);
  const foundingOffer = flag("founding_offer", true);
  return {
    enabled: false,
    provider: "stripe",
    mode: "disabled",
    live: false,
    priceLabel: "£14.99",
    interval: "month",
    freeLaunch,
    foundingOffer,
    note: configured
      ? "Stripe keys are present, but checkout is not live. Nothing is charged."
      : "Payments are not connected. The price is shown so the offer is clear. Nothing is charged.",
  };
}

export async function startCheckout(_userId: string): Promise<{ enabled: false; reason: string }> {
  return {
    enabled: false,
    reason: "Stripe is disabled in this beta. Membership is recorded as a placeholder and no payment is taken.",
  };
}
