# Grahalipi

Grahalipi is a mobile-friendly Vedic horoscope app. It casts a kundli from date of birth, exact time, and birth place, then answers questions in chat. When `XAI_API_KEY` is set, chat asks Grok for an answer from a compact chart summary. `prompts/grok-tokens.md` tells Grok to keep small questions short so each answer uses fewer tokens. Each answer and the current chat show the tokens used. Without that key, chat falls back to the chart rules and reports 0 LLM tokens.

The chart uses:

- Lahiri (Chitrapaksha) ayanamsa
- Sidereal rashi and the 27 nakshatras with pada
- Whole-sign houses from Lagna
- Vimshottari mahadasha and antardasha
- Birth panchang: vara, tithi, yoga, and karana
- Current transits of Saturn, Jupiter, Rahu, Ketu, and Mars
- Daily panchanga, tara, and Chandra bala from the janma nakshatra and rashi
- Muhurta windows for marriage, upanayana, namakarana, griha pravesh, travel, new work, a vehicle, and study

The app walks through the full flow in the UI: birth details, timezone conversion, sidereal positions, rashi and nakshatra, Lagna, dasha, reading, and chat. Home shows the chart at a glance, then life areas you can open: marriage, career, money, family, children, health, and the current period. The short reading stays available to everyone. A paid week, and the owner account, also open a 12-year report on the Periods tab. That report is calculated from dasha dates and Saturn and Jupiter transits, and it does not use Grok. Chat answers only the main question when one message combines two or three topics, and each reply starts with the question it answered.

Signup uses an email and a name. There is no password. The app sends a code to that email, and the account opens only after the code is confirmed. After signup, the same device stays signed in. On another device, confirm the same email with a new code. Registered emails and names are stored so the app can check them. The chart itself is calculated in the browser. A signed-in account can save kundlis on the server: 1 on a free account, and 3 during the ₹99 week. The home screen shows today’s panchang. Kundli matching shows the guna score for everyone, and the paid week also shows each koota note. A paid month can print the 12-year report, and can opt in to a dasha reminder email. Home also shows a daily Moon-sign note, Saturn’s Sade Sati or dhaiya, a namakaran sound, a name check, a birth-time check, the days left in the current dasha, the next janma nakshatra day, the next eclipse on this chart, and a kundli picture to share. The Chart tab draws the Navamsa chart and the birth sky. Periods lists pratyantar dasha. A chat answer lists the chart facts it used. Subscribers can check whether one date suits this chart, and can see the Manglik note. A subscriber can request a priest from a muhurta window. The owner receives an email with the family name, email, phone, kundli, event, date, time, and place. The owner can confirm or decline the request. Priest details are added later. The family pays the priest directly, and the owner records the amount due from the priest. A signed-in customer who is interested can open the E-Puja tab and book a puja with the language, the event name, the exact details, the name for the puja, a preferred date, an expected time, and a place. A muhurta booking request also asks for the expected time and the exact Bangalore location, because the priest visits in person. In-person visits are available in Bangalore only. A signed-in customer can open the Priest tab and ask for an in-person pooja visit in Bangalore, with the pooja name, exact details, date, expected time, exact location, and a quotation request. A signed-in customer can send feedback from Home with a star rating, an optional thumbs up, and an optional comment. That feedback is stored, and the owner can read it. That request is saved with the other booking requests, and the owner receives the same kind of email. The server checks opted-in accounts in the database every hour and sends the email when a mahadasha or antardasha ends within 3 days, even if that person is signed out. `POST /api/reminders` runs the same check when the request carries the job key stored for that app. Each saved kundli keeps the name, birth date, time, and place so another phone can open them. Chat stays in the browser. When you ask a chat question, the app sends the birth details to its server to rebuild that kundli. If Grok is connected, the server also sends a short chart summary and the question to Grok, and sends the current chat text when the language changes. Those chat details are not saved in the app database. The server does store the signed-in email’s chat plan: one free Grok question, then a ₹99 month. During that month it counts tokens and LLM cost, shows the spend so far, and stops at 50,000 tokens or ₹10 of LLM cost, whichever comes first. When spend reaches 80%, the app shows about how many questions can still be asked. When spend reaches 100%, chat stops until the customer subscribes again. A new ₹99 payment starts a new month and resets the spend. Home shows these terms. Payment uses Razorpay when `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are set. The server starts the week only after Razorpay reports a captured payment of exactly ₹99 that has not already been used. A signed-in user can pay with the checkout button or with a single-use ₹99 QR created for that account. A UPI reference starts the week only when that payment is linked to the same account. The owner account skips the payment check after the owner confirms the sign-in code sent to that email. Email me this reading sends that question and answer, plus the app link, to the signed-in email through Resend when `RESEND_API_KEY` is set. Birth time and place are not included in that email. Place search looks up coordinates through OpenStreetMap, with a built-in list of Indian cities if that lookup is unavailable.

The language picker covers English, Hindi, Bengali, Telugu, Marathi, Tamil, Urdu, Gujarati, Kannada, Malayalam, Odia, Punjabi, Assamese, Spanish, French, Portuguese, German, Arabic, Chinese, Japanese, Russian, and Indonesian. The choice is remembered on the device. Screen text, chart labels, life readings, chat answers, the calculation flow, and muhurta notes follow the selected language. Changing the language also translates the chat already on screen, and those translation tokens are added to the chat total. Rashi, nakshatra, and graha names use the local script for Indian languages. Hindi also translates the short rashi and nakshatra nature notes. Other languages translate the rashi notes; the longer nakshatra nature notes stay in English.

This is traditional Jyotish guidance, not medical, legal, or financial advice. Planetary positions are accurate to about one arcminute. A wrong birth time moves Lagna quickly, so use the time on the birth record when you have it.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL shown in the terminal. On iPhone or Android, use the same site in the browser, or add it to the home screen.

For Grok chat, set `XAI_API_KEY` from the Grok Console API keys page. The published app reads the same name from App Secrets. The key stays on the server. The token guide in `prompts/grok-tokens.md` is sent with each Grok call.

For the ₹99 week, set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` from the Razorpay dashboard. The secret stays on the server. Without those keys, chat tracking still runs and the pay button says payment is not connected. Creating a QR through the Razorpay API is an on-demand feature on the Razorpay account. If that feature is off, pay with the checkout button or enter the UPI reference after a QR payment. The server still checks that Razorpay captured exactly ₹99.

For reading emails and sign-in codes, set `RESEND_API_KEY` from the Resend dashboard. The key stays on the server. Without `RESEND_FROM`, mail is sent from `onboarding@resend.dev`, and Resend delivers only to the Resend account email. After a domain is verified, set `RESEND_FROM` to an address on that domain, such as `Grahalipi <codes@yourdomain.com>`. Without the key, the email button says email is not connected.

## Scripts

- `npm run dev` — development server
- `npm run build` — production build
- `npm run lint` — lint
- `npm run check:chart` — sanity-check ayanamsa, rashi, and dasha math
