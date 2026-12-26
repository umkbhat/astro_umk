# Naksha

Naksha is a mobile-friendly Vedic horoscope app. It casts a kundli from date of birth, exact time, and birth place, then answers questions in chat.

The chart uses:

- Lahiri (Chitrapaksha) ayanamsa
- Sidereal rashi and the 27 nakshatras with pada
- Whole-sign houses from Lagna
- Vimshottari mahadasha and antardasha
- Birth panchang: vara, tithi, yoga, and karana
- Current transits of Saturn, Jupiter, Rahu, Ketu, and Mars
- Daily panchanga, tara, and Chandra bala from the janma nakshatra and rashi
- Muhurta windows for marriage, upanayana, namakarana, griha pravesh, travel, new work, a vehicle, and study

The app walks through the full flow in the UI: birth details, timezone conversion, sidereal positions, rashi and nakshatra, Lagna, dasha, reading, and chat. Home shows the chart at a glance, then life areas you can open: marriage, career, money, family, children, health, and the current period.

Birth details and chat stay in the browser. There is no account and no database. Place search looks up coordinates through OpenStreetMap, with a built-in list of Indian cities if that lookup is unavailable.

This is traditional Jyotish guidance, not medical, legal, or financial advice. Planetary positions are accurate to about one arcminute. A wrong birth time moves Lagna quickly, so use the time on the birth record when you have it.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL shown in the terminal. On iPhone or Android, use the same site in the browser, or add it to the home screen.

## Scripts

- `npm run dev` — development server
- `npm run build` — production build
- `npm run lint` — lint
- `npm run check:chart` — sanity-check ayanamsa, rashi, and dasha math
