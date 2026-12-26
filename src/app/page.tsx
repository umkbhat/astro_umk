import { HoroscopeApp } from "@/components/horoscope-app";
import { LocaleProvider } from "@/components/locale-provider";

export default function Home() {
  return (
    <LocaleProvider>
      <HoroscopeApp />
    </LocaleProvider>
  );
}
