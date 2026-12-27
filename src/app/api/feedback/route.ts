import { emailForSession, ownerVerified } from "@/lib/plan";
import { sql } from "@/lib/db";
import { sessionToken, takeLimit, visitorId, withVisitorCookie } from "@/lib/rate-limit";

type FeedbackRow = {
  id: string;
  email: string;
  account_name: string;
  stars: number;
  thumbs_up: boolean;
  comment: string;
  created_at: string | Date;
};

function refuseCrossSite(request: Request): Response | null {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return Response.json({ error: "This request was blocked." }, { status: 403 });
  }
  return null;
}

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function POST(request: Request) {
  const blocked = refuseCrossSite(request);
  if (blocked) return blocked;

  const visitor = visitorId(request);
  const reply = (body: unknown, status = 200) =>
    withVisitorCookie(Response.json(body, { status }), request, visitor.id, visitor.fresh);

  if ((await takeLimit(`feedback:${visitor.id}`, 8, 10)) || (await takeLimit("feedback:all", 60, 10))) {
    return reply({ error: "Too many tries. Wait a few minutes and try again." }, 429);
  }

  const email = await emailForSession(sessionToken(request));
  if (!email) return reply({ error: "Sign up to send feedback." }, 401);

  let body: { action?: string; stars?: number; thumbsUp?: boolean; comment?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return reply({ error: "Could not read this feedback." }, 400);
  }

  const owner = await ownerVerified(email);

  if (body.action === "list") {
    if (owner) {
      const rows = await sql<FeedbackRow>(
        `select id, email, account_name, stars, thumbs_up, comment, created_at
         from app_feedback
         order by created_at desc
         limit 100`,
      );
      return reply({ feedback: rows, owner: true });
    }
    const rows = await sql<FeedbackRow>(
      `select id, email, account_name, stars, thumbs_up, comment, created_at
       from app_feedback
       where email = $1
       order by created_at desc
       limit 10`,
      [email],
    );
    return reply({
      feedback: rows.map((row) => ({ ...row, email: "", account_name: "" })),
      owner: false,
    });
  }

  if (body.action !== "submit") return reply({ error: "Unknown request." }, 400);

  const stars = Number(body.stars);
  const comment = clean(body.comment, 800);
  const thumbsUp = body.thumbsUp === true;
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
    return reply({ error: "Choose a star rating from 1 to 5." }, 400);
  }

  const account = await sql<{ name: string }>("select name from accounts where email = $1", [email]);
  if (!account[0]) return reply({ error: "Sign up to send feedback." }, 401);

  const id = crypto.randomUUID();
  const rows = await sql<FeedbackRow>(
    `insert into app_feedback (id, email, account_name, stars, thumbs_up, comment)
     values ($1, $2, $3, $4, $5, $6)
     returning id, email, account_name, stars, thumbs_up, comment, created_at`,
    [id, email, account[0].name, stars, thumbsUp, comment],
  );
  if (!rows[0]) return reply({ error: "Could not save this feedback." }, 500);
  return reply({ feedback: rows[0] });
}
