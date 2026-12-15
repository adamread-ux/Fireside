/**
 * Identity-check plug-in.
 *
 * The screen in the app is a stub. It must not collect or store passport,
 * driving-licence, or selfie images. A public launch should replace
 * completeStub() with a provider session (Yoti or Onfido): create a session,
 * send the member to the provider, and set id_verified only from the
 * provider's signed webhook after an age check of 30 to 45.
 */
export const verificationProvider = {
  id: "stub",
  label: "Stub (replace with Yoti or Onfido)",
};

export function verificationInfo() {
  return {
    provider: verificationProvider.id,
    stub: true,
    note: "No identity document is collected. This only marks the account so messaging can be tried. Swap server/verification.ts for Yoti or Onfido before launch.",
  };
}
