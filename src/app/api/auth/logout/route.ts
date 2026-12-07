import { clearRefreshToken, getRefreshToken, googleEnv } from "@/lib/session";

export async function POST() {
  try {
    const rt = await getRefreshToken(googleEnv().secret);
    if (rt) {
      await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(rt)}`, { method: "POST" });
    }
  } catch {}
  await clearRefreshToken();
  return Response.json({ ok: true });
}
