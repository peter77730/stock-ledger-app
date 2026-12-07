import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { STATE_COOKIE, googleEnv, setRefreshToken } from "@/lib/session";

export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin;
  const fail = (reason: string) => Response.redirect(`${origin}/?login_error=${encodeURIComponent(reason)}`, 302);
  const sp = req.nextUrl.searchParams;
  const jar = await cookies();
  const expected = jar.get(STATE_COOKIE)?.value;
  jar.delete(STATE_COOKIE);

  if (sp.get("error")) return fail(sp.get("error")!);
  const code = sp.get("code");
  if (!code || !expected || sp.get("state") !== expected) return fail("登入驗證失敗，請再試一次");

  const env = googleEnv();
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.clientId,
      client_secret: env.clientSecret,
      redirect_uri: `${origin}/api/auth/callback`,
      grant_type: "authorization_code",
    }),
  });
  const data = (await res.json()) as { refresh_token?: string; error?: string };
  if (!res.ok || !data.refresh_token) return fail(data.error ?? "無法取得授權");
  await setRefreshToken(data.refresh_token, env.secret);
  return Response.redirect(`${origin}/`, 302);
}
