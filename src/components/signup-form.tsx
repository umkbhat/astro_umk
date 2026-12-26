"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocale } from "@/components/locale-provider";
import { phrase } from "@/lib/i18n/phrases";
import type { Account } from "@/lib/account";

export function SignupForm({ onReady }: { onReady: (account: Account) => void }) {
  const { locale, tx } = useLocale();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [needsName, setNeedsName] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [welcome, setWelcome] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/account", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          needsName ? { action: "signup", email, name } : { action: "check", email },
        ),
      });
      const data = (await response.json()) as {
        registered?: boolean;
        name?: string;
        email?: string;
        error?: string;
      };
      if (!response.ok) {
        setError(
          data.error === "Enter a valid email."
            ? phrase(locale, "badEmail")
            : data.error === "Enter your name."
              ? phrase(locale, "badName")
              : tx("couldNotCheck"),
        );
        return;
      }
      if (!needsName && !data.registered) {
        setNeedsName(true);
        setWelcome(tx("newEmail"));
        return;
      }
      if (data.email && data.name) {
        onReady({ email: data.email, name: data.name });
      }
    } catch {
      setError(tx("couldNotReach"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="signup-email">{tx("email")}</Label>
        <Input
          id="signup-email"
          type="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setNeedsName(false);
            setWelcome("");
          }}
          placeholder={tx("emailPlaceholder")}
          className="naksha-input h-12"
          autoComplete="email"
          required
        />
      </div>
      {needsName ? (
        <div className="space-y-1.5">
          <Label htmlFor="signup-name">{tx("yourName")}</Label>
          <Input
            id="signup-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={tx("accountNamePlaceholder")}
            className="naksha-input h-12"
            autoComplete="name"
            required
          />
        </div>
      ) : null}
      {welcome ? <p className="text-sm leading-6 text-[#d9cbb8]">{welcome}</p> : null}
      {error ? <p className="text-sm text-[#f0b4a8]">{error}</p> : null}
      <Button
        type="submit"
        disabled={busy}
        className="h-12 w-full bg-[#d4b483] text-[#1a1424] hover:bg-[#e4c89a]"
      >
        {busy ? tx("checking") : needsName ? tx("createAccount") : tx("continue")}
      </Button>
      <p className="text-xs leading-5 text-[#cbbba8]">
        {tx("signupNote")}
      </p>
    </form>
  );
}
