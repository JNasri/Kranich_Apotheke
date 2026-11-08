import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";
const prefix = "sha256:";
const material = (password: string) =>
  createHash("sha256").update(password, "utf8").digest("base64");
/** Versioned prehash avoids bcrypt's silent 72-byte truncation, including Unicode passwords. */
export async function hashPassword(password: string) {
  return prefix + (await bcrypt.hash(material(password), 12));
}
export async function verifyPassword(password: string, stored: string) {
  return stored.startsWith(prefix)
    ? bcrypt.compare(material(password), stored.slice(prefix.length))
    : bcrypt.compare(password, stored);
}
