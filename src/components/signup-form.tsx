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
  const [code, setCode] = useState("");
  const [verifyToken, setVerifyToken] = useState("");
  const [step, setStep] = useState<"email" | "code" | "name">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [welcome, setWelcome] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const payload =
        step === "name"
          ? { action: "signup", email, name, verifyToken }
          : step === "code"
            ? { action: "verify", email, code }
            : { action: "start", email };
      const response = await fetch("/api/account", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as {
        sent?: boolean;
        needsName?: boolean;
        verifyToken?: string;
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
              : data.error === "Email is not connected yet."
                ? tx("mailNeeded")
                : data.error === "That code did not match." || data.error === "Enter the 6-digit code."
                  ? tx("badCode")
                  : data.error === "Could not send the code."
                    ? tx("couldNotSend")
                    : data.error === "The email key was rejected."
                      ? tx("mailKeyRejected")
                      : data.error === "The sending address is not on a verified domain yet."
                        ? tx("mailDomain")
                        : data.error === "Too many tries. Wait a few minutes and try again."
                          ? tx("tooManyTries")
                          : data.error?.startsWith("Until a sending domain is verified")
                            ? data.error
                            : tx("couldNotCheck"),
        );
        return;
      }
      if (step === "email" && data.sent) {
        setStep("code");
        setWelcome(tx("codeSent"));
        return;
      }
      if (data.needsName && data.verifyToken) {
        setVerifyToken(data.verifyToken);
        setStep("name");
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
            setStep("email");
            setCode("");
            setVerifyToken("");
            setWelcome("");
          }}
          placeholder={tx("emailPlaceholder")}
          className="naksha-input h-12"
          autoComplete="email"
          required
        />
      </div>
      {step !== "email" ? (
        <div className="space-y-1.5">
          <Label htmlFor="signup-code">{tx("emailCode")}</Label>
          <Input
            id="signup-code"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            inputMode="numeric"
            placeholder={tx("emailCode")}
            className="naksha-input h-12"
            autoComplete="one-time-code"
            required={step === "code"}
            disabled={step === "name"}
          />
        </div>
      ) : null}
      {step === "name" ? (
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
        {busy ? tx("checking") : step === "name" ? tx("createAccount") : step === "code" ? tx("confirmCode") : tx("sendCode")}
      </Button>
      <p className="text-xs leading-5 text-[#cbbba8]">
        {tx("signupNote")}
      </p>
    </form>
  );
}
