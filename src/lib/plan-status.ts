export type PlanStatus = {
  email: string;
  paid: boolean;
  freeLeft: number;
  expiresAt: string | null;
  tokensUsed: number;
  tokenLimit: number;
  costInr: number;
  costLimitInr: number;
  canAsk: boolean;
  canTranslate: boolean;
  reason: "ok" | "pay" | "limit";
  owner: boolean;
  ownerPending: boolean;
};
