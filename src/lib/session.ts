import "server-only";
// 把 Google refresh token 加密後存在 httpOnly cookie，伺服器不需要資料庫
import { cookies } from "next/headers";

export const RT_COOKIE = "sa_rt";
export const STATE_COOKIE = "sa_state";
const MAX_AGE = 60 * 60 * 24 * 180; // 180 天

export function googleEnv() {
  const clientId = process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const secret = process.env.AUTH_SECRET;
  if (!clientId || !clientSecret || !secret) {
    throw new Error("缺少環境變數：GOOGLE_CLIENT_ID、GOOGLE_CLIENT_SECRET、AUTH_SECRET");
  }
  return { clientId, clientSecret, secret };
}

const b64u = {
  enc: (buf: ArrayBuffer | Uint8Array) =>
    Buffer.from(buf instanceof Uint8Array ? buf : new Uint8Array(buf)).toString("base64url"),
  dec: (s: string) => new Uint8Array(Buffer.from(s, "base64url")),
};

async function key(secret: string) {
  const raw = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function seal(value: string, secret: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(secret), new TextEncoder().encode(value));
  return `${b64u.enc(iv)}.${b64u.enc(ct)}`;
}

export async function unseal(token: string, secret: string): Promise<string | null> {
  try {
    const [iv, ct] = token.split(".");
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64u.dec(iv) }, await key(secret), b64u.dec(ct));
    return new TextDecoder().decode(pt);
  } catch {
    return null;
  }
}

export async function setRefreshToken(rt: string, secret: string) {
  (await cookies()).set(RT_COOKIE, await seal(rt, secret), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function getRefreshToken(secret: string): Promise<string | null> {
  const c = (await cookies()).get(RT_COOKIE)?.value;
  return c ? unseal(c, secret) : null;
}

export async function clearRefreshToken() {
  (await cookies()).delete(RT_COOKIE);
}
