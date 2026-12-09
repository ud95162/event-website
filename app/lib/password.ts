import crypto from "crypto";
import { promisify } from "util";

// Organizer passwords are stored as "scrypt$<salt>$<hash>".
const scrypt = promisify(crypto.scrypt) as (password: string, salt: Buffer, length: number) => Promise<Buffer>;
const PREFIX = "scrypt$";

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  return `${PREFIX}${salt.toString("hex")}$${(await scrypt(password, salt, 64)).toString("hex")}`;
}

/** True for a password saved before hashing; replace it after it next matches. */
export const isPlainText = (stored: string) => !stored.startsWith(PREFIX);

export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  if (!stored) return false;
  if (isPlainText(stored)) return password === stored;
  const [, salt, hash] = stored.split("$");
  const expected = Buffer.from(hash ?? "", "hex");
  if (expected.length !== 64) return false;
  return crypto.timingSafeEqual(await scrypt(password, Buffer.from(salt, "hex"), 64), expected);
}
