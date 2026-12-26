export type Account = {
  email: string;
  name: string;
};

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function validEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 120;
}

export function validName(value: string): boolean {
  const name = value.trim();
  return name.length >= 1 && name.length <= 80;
}
