export type PlanStatus = {
  email: string;
  paid: boolean;
  freeLeft: number;
  expiresAt: string | null;
  tokensUsed: number;
  tokenLimit: number;
  tokensLeft: number;
  questionsLeft: number;
  asksUsed: number;
  costInr: number;
  costLimitInr: number;
  canAsk: boolean;
  canTranslate: boolean;
  reason: "ok" | "pay" | "limit";
  owner: boolean;
  ownerPending: boolean;
};
