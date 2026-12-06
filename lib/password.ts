import { randomBytes, scrypt, scryptSync, timingSafeEqual } from "node:crypto";

const FORMAT = "scrypt-v1";
const OPTIONS = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

const derive = (password: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 32, OPTIONS, (error, key) => (error ? reject(error) : resolve(key)));
  });

/** Returns "scrypt-v1$<salt>$<hash>". */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  return [FORMAT, salt, (await derive(password, salt)).toString("hex")].join("$");
}

/** Synchronous hash for the one-time upgrade of plain-text passwords, which runs inside a transaction. */
export function hashPasswordSync(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return [FORMAT, salt, scryptSync(password, salt, 32, OPTIONS).toString("hex")].join("$");
}

export async function matchesPassword(password: string, stored: string | null): Promise<boolean> {
  if (!stored) return false; // accounts from the earliest databases may have no password
  const [version, salt, hex] = stored.split("$");
  if (version !== FORMAT || !/^[a-f0-9]{32}$/.test(salt) || !/^[a-f0-9]{64}$/.test(hex)) return false;
  return timingSafeEqual(await derive(password, salt), Buffer.from(hex, "hex"));
}
