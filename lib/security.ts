import { createHash, createHmac, randomBytes } from "node:crypto";

export function pinLookup(pharmacyId: string, pin: string) {
  const secret = process.env.PIN_LOOKUP_SECRET || process.env.AUTH_SECRET;
  if (!secret || secret.length < 32)
    throw new Error("A secret with at least 32 characters is required.");
  return createHmac("sha256", secret)
    .update(`${pharmacyId}:${pin}`)
    .digest("hex");
}
export function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
export function newToken() {
  return randomBytes(32).toString("base64url");
}
export function validNewPin(pin: string) {
  return /^\d{4,6}$/.test(pin);
}
