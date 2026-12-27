"use client";

import { useEffect, useState } from "react";
import { Star, ThumbsUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useLocale } from "@/components/locale-provider";

type FeedbackView = {
  id: string;
  email: string;
  account_name: string;
  stars: number;
  thumbs_up: boolean;
  comment: string;
  created_at: string;
};

export function FeedbackPanel() {
  const { tx } = useLocale();
  const [stars, setStars] = useState(0);
  const [thumbsUp, setThumbsUp] = useState(false);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [items, setItems] = useState<FeedbackView[]>([]);
  const [owner, setOwner] = useState(false);

  function load() {
    void fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "list" }),
    })
      .then(async (response) => {
        const payload = (await response.json()) as { feedback?: FeedbackView[]; owner?: boolean };
        if (!response.ok || !payload.feedback) return;
        setItems(payload.feedback);
        setOwner(Boolean(payload.owner));
      })
      .catch(() => undefined);
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <section className="space-y-3">
      <form
        className="naksha-card space-y-3 rounded-3xl p-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (stars < 1) {
            setMessage(tx("feedbackNeed"));
            return;
          }
          setBusy(true);
          setMessage("");
          void fetch("/api/feedback", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "submit", stars, thumbsUp, comment }),
          })
            .then(async (response) => {
              const payload = (await response.json()) as { error?: string };
              if (!response.ok) {
                setMessage(payload.error || tx("feedbackFailed"));
                return;
              }
              setMessage(tx("feedbackSaved"));
              setComment("");
              setThumbsUp(false);
              setStars(0);
              load();
            })
            .catch(() => setMessage(tx("feedbackFailed")))
            .finally(() => setBusy(false));
        }}
      >
        <div>
          <h2 className="font-heading text-2xl">{tx("feedbackTitle")}</h2>
          <p className="mt-1 text-sm leading-6 text-[#d9cbb8]">{tx("feedbackLead")}</p>
        </div>
        <div>
          <p className="mb-2 text-sm text-[#d9cbb8]">{tx("feedbackStars")}</p>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                aria-label={tx("feedbackStar", { n: value })}
                aria-pressed={stars === value}
                onClick={() => setStars(value)}
                className={`flex size-11 items-center justify-center rounded-full ${
                  stars >= value ? "bg-[#d4b483] text-[#1a1424]" : "border border-[#d4b483]/40 bg-[#1a1424] text-[#f7f1e8]"
                }`}
              >
                <Star className="size-5" fill={stars >= value ? "currentColor" : "none"} />
              </button>
            ))}
          </div>
        </div>
        <button
          type="button"
          aria-pressed={thumbsUp}
          onClick={() => setThumbsUp((on) => !on)}
          className={`flex h-11 items-center gap-2 rounded-full px-4 text-sm ${
            thumbsUp ? "bg-[#d4b483] text-[#1a1424]" : "border border-[#d4b483]/40 bg-[#1a1424] text-[#f7f1e8]"
          }`}
        >
          <ThumbsUp className="size-4" />
          {tx("feedbackThumb")}
        </button>
        <Textarea
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          placeholder={tx("feedbackComment")}
          className="min-h-24 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
        />
        <Button type="submit" disabled={busy} className="h-11 w-full bg-[#d4b483] text-[#1a1424] hover:bg-[#e4c89a]">
          {busy ? tx("feedbackSending") : tx("feedbackSend")}
        </Button>
        {message ? <p className="text-sm text-[#d9cbb8]">{message}</p> : null}
      </form>

      {items.length > 0 ? (
        <div className="space-y-2">
          <p className="text-sm text-[#d4b483]">{owner ? tx("feedbackOwnerTitle") : tx("feedbackMine")}</p>
          {items.map((item) => (
            <article key={item.id} className="naksha-card rounded-2xl p-3 text-sm leading-6">
              <p>
                {item.stars} / 5{item.thumbs_up ? ` · ${tx("feedbackThumb")}` : ""}
              </p>
              {owner ? (
                <p className="text-[#d9cbb8]">
                  {item.account_name} · {item.email}
                </p>
              ) : null}
              {item.comment ? <p>{item.comment}</p> : null}
            </article>
          ))}
        </div>
      ) : owner ? (
        <p className="text-sm text-[#d9cbb8]">{tx("feedbackOwnerEmpty")}</p>
      ) : null}
    </section>
  );
}
