import { sql } from "@/lib/db";

const COOKIE = "naksha_vid";
const SESSION = "naksha_sid";

export function visitorId(request: Request): { id: string; fresh: boolean } {
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.match(/(?:^|;\s*)naksha_vid=([a-zA-Z0-9-]{8,80})/);
  if (match?.[1]) return { id: match[1], fresh: false };
  return { id: crypto.randomUUID(), fresh: true };
}

export function withVisitorCookie(response: Response, request: Request, id: string, fresh: boolean): Response {
  if (!fresh) return response;
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  response.headers.append(
    "Set-Cookie",
    `${COOKIE}=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure}`,
  );
  return response;
}

export function sessionToken(request: Request): string | null {
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.match(/(?:^|;\s*)naksha_sid=([a-zA-Z0-9-]{8,80})/);
  return match?.[1] ?? null;
}

export function withSessionCookie(response: Response, request: Request, token: string): Response {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  response.headers.append(
    "Set-Cookie",
    `${SESSION}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure}`,
  );
  return response;
}

export function clearSessionCookie(response: Response, request: Request): Response {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  response.headers.append("Set-Cookie", `${SESSION}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
  return response;
}

export async function takeLimit(key: string, max: number, windowMinutes: number): Promise<boolean> {
  const rows = await sql<{ count: number }>(
    `insert into rate_limits (key, window_start, count)
     values ($1, now(), 1)
     on conflict (key) do update set
       count = case
         when rate_limits.window_start < now() - ($2::text || ' minutes')::interval then 1
         else rate_limits.count + 1
       end,
       window_start = case
         when rate_limits.window_start < now() - ($2::text || ' minutes')::interval then now()
         else rate_limits.window_start
       end
     returning count`,
    [key, String(windowMinutes)],
  );
  return (rows[0]?.count ?? max + 1) > max;
}
