import { randomBytes, scrypt, scryptSync, timingSafeEqual } from "node:crypto";

function derive(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 32, options, (error, key) => error ? reject(error) : resolve(key));
  });
}
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const format = "scrypt-v1";

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const key = await derive(password, salt);
  return [format, salt, key.toString("hex")].join("$");
}

// The one-time SQLite migration runs synchronously inside a write transaction.
export function hashLegacyPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const key = scryptSync(password, salt, 32, options);
  return [format, salt, key.toString("hex")].join("$");
}

export async function matchesPassword(password: string, stored: string): Promise<boolean> {
  const [version, salt, hex] = stored.split("$");
  if (version !== format || !/^[a-f0-9]{32}$/.test(salt) || !/^[a-f0-9]{64}$/.test(hex)) return false;
  const key = await derive(password, salt);
  return timingSafeEqual(key, Buffer.from(hex, "hex"));
}
