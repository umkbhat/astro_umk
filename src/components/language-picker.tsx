"use client";

import { LOCALES, LOCALE_META } from "@/lib/i18n/locale";
import { useLocale } from "@/components/locale-provider";

export function LanguagePicker() {
  const { locale, setLocale, tx } = useLocale();
  return (
    <label className="flex items-center gap-2 text-xs text-[#d9cbb8]">
      <span className="sr-only">{tx("language")}</span>
      <select
        aria-label={tx("language")}
        value={locale}
        onChange={(event) => setLocale(event.target.value as typeof locale)}
        className="h-10 max-w-[9.5rem] rounded-xl border border-[#d4b483]/40 bg-[#1a1424] px-2 text-sm text-[#f7f1e8]"
      >
        {LOCALES.map((item) => (
          <option key={item} value={item}>
            {LOCALE_META[item].native}
          </option>
        ))}
      </select>
    </label>
  );
}
