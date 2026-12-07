import { clearRefreshToken, getRefreshToken, googleEnv } from "@/lib/session";

// 用 cookie 裡的 refresh token 換一組短期 access token 給前端呼叫 Google API
export async function POST() {
  let env;
  try {
    env = googleEnv();
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "設定錯誤" }, { status: 500 });
  }
  const rt = await getRefreshToken(env.secret);
  if (!rt) return Response.json({ error: "not_logged_in" }, { status: 401 });

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.clientId,
      client_secret: env.clientSecret,
      refresh_token: rt,
      grant_type: "refresh_token",
    }),
  });
  const data = (await res.json()) as { access_token?: string; expires_in?: number; error?: string };
  if (!res.ok || !data.access_token) {
    if (data.error === "invalid_grant") {
      await clearRefreshToken();
      return Response.json({ error: "not_logged_in" }, { status: 401 });
    }
    return Response.json({ error: data.error ?? "token_error" }, { status: 502 });
  }
  return Response.json(
    { access_token: data.access_token, expires_in: data.expires_in ?? 3600 },
    { headers: { "Cache-Control": "no-store" } },
  );
}
