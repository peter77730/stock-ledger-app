import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { STATE_COOKIE, googleEnv } from "@/lib/session";

// 整頁跳轉到 Google 登入（手機、加到主畫面的 PWA 都能用，不靠彈出視窗）
export async function GET(req: NextRequest) {
  let env;
  try {
    env = googleEnv();
  } catch (e) {
    return new Response(e instanceof Error ? e.message : "設定錯誤", { status: 500 });
  }
  const state = crypto.randomUUID();
  (await cookies()).set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  const params = new URLSearchParams({
    client_id: env.clientId,
    redirect_uri: `${req.nextUrl.origin}/api/auth/callback`,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/drive.file",
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return Response.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`, 302);
}
