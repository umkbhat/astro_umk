import type { Locale } from "../i18n/locale";
import { nakshatraNature, rashiNature } from "../i18n/nature";
import {
  dignityWord,
  houseTopic,
  phrase,
  remedyText,
} from "../i18n/phrases";
import { karanaLabel, pakshaLabel, tithiLabel, varaLabel, yogaLabel } from "../i18n/panchang";
import { grahaName, nakshatraName, rashiName } from "../i18n/terms";
import { NAKSHATRAS, RASHIS } from "./constants";
import type { Chart, PlanetPlacement } from "./chart";
import { formatPeriodDate } from "./dasha";
import { currentTransits, sadeSatiActive } from "./transits";

function planet(chart: Chart, name: PlanetPlacement["graha"]) {
  return chart.planets.find((item) => item.graha === name)!;
}

function signOf(locale: Locale, index: number) {
  return rashiName(locale, index);
}

function grahaOf(locale: Locale, name: string) {
  return grahaName(locale, name);
}

function nakOf(locale: Locale, name: string) {
  return nakshatraName(locale, name);
}

function lagnaNakshatraName(chart: Chart, locale: Locale) {
  const raw = chart.lagnaNakshatra.replace(/ pada \d+$/, "");
  return nakOf(locale, raw);
}

function houseLine(chart: Chart, house: number, locale: Locale): string {
  const item = chart.houses[house - 1];
  const occupants = item.occupants.length
    ? item.occupants.map((name) => grahaOf(locale, name)).join(", ")
    : phrase(locale, "rNoGraha");
  return phrase(locale, "rHouseLine", {
    house,
    sign: signOf(locale, item.sign),
    topic: houseTopic(locale, house),
    occupants,
  });
}

export type Reading = {
  overview: string;
  good: string[];
  caution: string[];
  remedies: string[];
  career: string;
  marriage: string;
  wealth: string;
  health: string;
  dasha: string;
  transit: string;
};

export type LifeArea = {
  id: string;
  title: string;
  summary: string;
  lead: string;
  points: string[];
};

function joinSentences(parts: string[]) {
  return parts.filter(Boolean).join(" ");
}

export function buildReading(chart: Chart, now = new Date(), locale: Locale = "en"): Reading {
  const lagna = RASHIS[chart.lagnaSign];
  const moon = planet(chart, "Moon");
  const sun = planet(chart, "Sun");
  const tenth = chart.houses[9];
  const second = chart.houses[1];
  const sixth = chart.houses[5];
  const transits = currentTransits(chart, now, locale);
  const maha = chart.currentDasha.maha;
  const antar = chart.currentDasha.antar;

  const good: string[] = [];
  const caution: string[] = [];

  good.push(
    phrase(locale, "rJanmaRashi", {
      rashi: signOf(locale, chart.moonSign),
      lord: grahaOf(locale, RASHIS[chart.moonSign].lord),
      nature: rashiNature(locale, chart.moonSign),
    }),
  );
  good.push(
    phrase(locale, "rJanmaNak", {
      nakshatra: nakOf(locale, chart.moonNakshatra),
      pada: chart.moonPada,
      lord: grahaOf(locale, chart.moonNakshatraLord),
      nature: nakshatraNature(locale, chart.moonNakshatra),
    }),
  );
  if (moon.dignity === "Exalted" || moon.dignity === "Own sign") {
    good.push(
      phrase(locale, "rMoonStrong", {
        dignity: dignityWord(locale, moon.dignity),
        sign: signOf(locale, moon.sign),
      }),
    );
  }
  if (sun.dignity === "Exalted" || sun.dignity === "Own sign") {
    good.push(
      phrase(locale, "rSunStrong", {
        dignity: dignityWord(locale, sun.dignity),
        sign: signOf(locale, sun.sign),
      }),
    );
  }
  for (const yoga of localizedYogas(chart, locale)) {
    if (yoga.kind === "good") good.push(yoga.text);
  }
  const tenthLord = planet(chart, RASHIS[tenth.sign].lord as PlanetPlacement["graha"]);
  if (tenthLord && [1, 9, 10, 11].includes(tenthLord.house)) {
    good.push(
      phrase(locale, "rTenth", {
        lord: grahaOf(locale, tenthLord.graha),
        house: tenthLord.house,
      }),
    );
  }

  if (moon.dignity === "Debilitated") caution.push(phrase(locale, "rMoonDebil"));
  if (moon.combust) caution.push(phrase(locale, "rMoonCombust"));
  for (const item of chart.planets) {
    if (item.dignity === "Debilitated" && item.graha !== "Moon") {
      caution.push(
        phrase(locale, "rDebil", {
          graha: grahaOf(locale, item.graha),
          sign: signOf(locale, item.sign),
        }),
      );
    }
    if (item.combust) {
      caution.push(phrase(locale, "rCombust", { graha: grahaOf(locale, item.graha) }));
    }
  }
  for (const yoga of localizedYogas(chart, locale)) {
    if (yoga.kind === "caution") caution.push(yoga.text);
  }
  if (sadeSatiActive(transits)) {
    caution.push(transits.find((item) => item.graha === "Saturn")!.text);
  }
  if (sixth.occupants.includes("Saturn") || sixth.occupants.includes("Rahu")) {
    caution.push(phrase(locale, "rSixth"));
  }

  const weak = chart.planets
    .filter((item) => item.dignity === "Debilitated" || item.combust || item.house === 6 || item.house === 8 || item.house === 12)
    .map((item) => item.graha);
  const remedyLords = Array.from(new Set([chart.moonNakshatraLord, maha.lord, ...weak])).slice(0, 4);

  const remedies = [
    phrase(locale, "rRemedyIntro"),
    ...remedyLords.map((lord) => `${grahaOf(locale, lord)}: ${remedyText(locale, lord)}`),
    phrase(locale, "rWeekly"),
  ];

  const overview = joinSentences([
    phrase(locale, "rBorn", {
      name: chart.input.name || phrase(locale, "rNative"),
      lagna: signOf(locale, chart.lagnaSign),
      degree: chart.lagnaDegree,
      nakshatra: lagnaNakshatraName(chart, locale),
      moonNak: nakOf(locale, chart.moonNakshatra),
      pada: chart.moonPada,
    }),
    phrase(locale, "rLagnaLord", {
      lord: grahaOf(locale, lagna.lord),
      nature: rashiNature(locale, chart.lagnaSign),
    }),
    phrase(locale, "rSigns", {
      moon: signOf(locale, chart.moonSign),
      sun: signOf(locale, chart.sunSign),
    }),
    phrase(locale, "rPanchang", {
      vara: varaLabel(locale, chart.panchang.vara),
      paksha: pakshaLabel(locale, chart.panchang.paksha),
      tithi: tithiLabel(locale, chart.panchang.tithi),
      yoga: yogaLabel(locale, chart.panchang.yoga),
      karana: karanaLabel(locale, chart.panchang.karana),
    }),
    chart.input.timeUnknown ? phrase(locale, "rTimeUnknown") : phrase(locale, "rHouses"),
  ]);

  const career = joinSentences([
    houseLine(chart, 10, locale),
    phrase(locale, "rCareerLord", { lord: grahaOf(locale, RASHIS[tenth.sign].lord) }),
    tenth.occupants.length
      ? phrase(locale, "rCareerOcc", {
          grahas: tenth.occupants.map((name) => grahaOf(locale, name)).join(` ${phrase(locale, "andWord")} `),
        })
      : phrase(locale, "rCareerEmpty"),
    phrase(locale, "rCareerAdvice"),
  ]);

  const marriage = marriageReading(chart, locale);

  const wealth = joinSentences([
    houseLine(chart, 2, locale),
    houseLine(chart, 11, locale),
    phrase(locale, "rWealthJupiter", {
      lord: grahaOf(locale, RASHIS[second.sign].lord),
      house: planet(chart, "Jupiter").house,
    }),
    phrase(locale, "rWealthAdvice"),
  ]);

  const health = joinSentences([
    houseLine(chart, 1, locale),
    houseLine(chart, 6, locale),
    phrase(locale, "rHealthLords", {
      lagna: signOf(locale, chart.lagnaSign),
      lord: grahaOf(locale, RASHIS[sixth.sign].lord),
    }),
    phrase(locale, "rHealthClinic"),
  ]);

  const dasha = joinSentences([
    phrase(locale, "rDasha", {
      lord: grahaOf(locale, maha.lord),
      start: formatPeriodDate(maha.start, locale),
      end: formatPeriodDate(maha.end, locale),
    }),
    antar
      ? phrase(locale, "rAntar", {
          lord: grahaOf(locale, antar.lord),
          end: formatPeriodDate(antar.end, locale),
        })
      : phrase(locale, "rNoAntar"),
    phrase(locale, "rDashaTone", {
      lord: grahaOf(locale, maha.lord),
      remedy: remedyText(locale, maha.lord),
    }),
    antar ? phrase(locale, "rAntarTone", { lord: grahaOf(locale, antar.lord) }) : "",
  ]);

  const transit = transits.map((item) => item.text).join(" ");

  if (good.length === 0) good.push(phrase(locale, "rNoGood"));
  if (caution.length === 0) caution.push(phrase(locale, "rNoCaution"));

  return { overview, good, caution, remedies, career, marriage, wealth, health, dasha, transit };
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.।!?۔])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function lordOf(chart: Chart, house: number) {
  const sign = chart.houses[house - 1].sign;
  return planet(chart, RASHIS[sign].lord as PlanetPlacement["graha"]);
}

function houseFrom(fromSign: number, sign: number) {
  return ((sign - fromSign + 12) % 12) + 1;
}

function marriageReading(chart: Chart, locale: Locale): string {
  const seventh = chart.houses[6];
  const seventhLord = lordOf(chart, 7);
  const venus = planet(chart, "Venus");
  const jupiter = planet(chart, "Jupiter");
  const mars = planet(chart, "Mars");
  const moon = planet(chart, "Moon");
  const manglikHouses = [1, 4, 7, 8, 12];
  const marsFromMoon = houseFrom(moon.sign, mars.sign);
  const marsFromVenus = houseFrom(venus.sign, mars.sign);
  const timingLords = new Set(
    [seventhLord.graha, "Venus", ...seventh.occupants].filter(Boolean),
  );
  const dashaTouchesMarriage =
    timingLords.has(chart.currentDasha.maha.lord) ||
    (chart.currentDasha.antar ? timingLords.has(chart.currentDasha.antar.lord) : false);
  const lords = [chart.currentDasha.maha.lord, chart.currentDasha.antar?.lord]
    .filter(Boolean)
    .map((lord) => grahaOf(locale, lord!))
    .join(` ${phrase(locale, "andWord")} `);

  return joinSentences([
    houseLine(chart, 7, locale),
    phrase(locale, "rMarriageLord", {
      lord: grahaOf(locale, seventhLord.graha),
      sign: signOf(locale, seventhLord.sign),
      house: seventhLord.house,
      navamsa: signOf(locale, Math.max(0, RASHIS.findIndex((item) => item.en === seventhLord.navamsa))),
    }),
    phrase(locale, "rVenus", {
      sign: signOf(locale, venus.sign),
      house: venus.house,
      dignity: dignityWord(locale, venus.dignity),
      navamsa: signOf(locale, Math.max(0, RASHIS.findIndex((item) => item.en === venus.navamsa))),
    }),
    phrase(locale, "rJupiter", {
      sign: signOf(locale, jupiter.sign),
      house: jupiter.house,
    }),
    manglikHouses.includes(mars.house)
      ? phrase(locale, "rManglik", { house: mars.house, moon: marsFromMoon, venus: marsFromVenus })
      : phrase(locale, "rNotManglik", { house: mars.house, moon: marsFromMoon, venus: marsFromVenus }),
    dashaTouchesMarriage
      ? phrase(locale, "rDashaMarriage", { lords })
      : phrase(locale, "rDashaOther", { lord: grahaOf(locale, chart.currentDasha.maha.lord) }),
    phrase(locale, "rMatch"),
  ]);
}

const AREA_TITLE: Record<Locale, Record<string, string>> = {
  en: { marriage: "Marriage and partnership", career: "Career and work", wealth: "Money and gains", family: "Home and family", children: "Children and learning", health: "Health and daily strain", timing: "Current period" },
  hi: { marriage: "विवाह और साझेदारी", career: "करियर और काम", wealth: "धन और लाभ", family: "घर और परिवार", children: "संतान और शिक्षा", health: "स्वास्थ्य और दैनिक दबाव", timing: "वर्तमान काल" },
  bn: { marriage: "বিবাহ ও অংশীদারিত্ব", career: "কর্ম ও কাজ", wealth: "অর্থ ও লাভ", family: "ঘর ও পরিবার", children: "সন্তান ও শিক্ষা", health: "স্বাস্থ্য ও দৈনন্দিন চাপ", timing: "বর্তমান কাল" },
  te: { marriage: "వివాహం, భాగస్వామ్యం", career: "వృత్తి, పని", wealth: "ధనం, లాభం", family: "ఇల్లు, కుటుంబం", children: "సంతానం, విద్య", health: "ఆరోగ్యం, రోజువారీ ఒత్తిడి", timing: "ప్రస్తుత కాలం" },
  mr: { marriage: "विवाह आणि भागीदारी", career: "करिअर आणि काम", wealth: "धन आणि लाभ", family: "घर आणि कुटुंब", children: "अपत्य आणि शिक्षण", health: "आरोग्य आणि रोजचा ताण", timing: "सध्याचा काळ" },
  ta: { marriage: "திருமணம் மற்றும் கூட்டாண்மை", career: "தொழில் மற்றும் வேலை", wealth: "பணம் மற்றும் லாபம்", family: "வீடு மற்றும் குடும்பம்", children: "குழந்தைகள் மற்றும் கல்வி", health: "உடல்நலம் மற்றும் தினசரி அழுத்தம்", timing: "தற்போதைய காலம்" },
  ur: { marriage: "شادی اور شراکت", career: "کیریئر اور کام", wealth: "دولت اور فائدہ", family: "گھر اور خاندان", children: "اولاد اور تعلیم", health: "صحت اور روزمرہ دباؤ", timing: "موجودہ دور" },
  gu: { marriage: "લગ્ન અને ભાગીદારી", career: "કારકિર્દી અને કામ", wealth: "ધન અને લાભ", family: "ઘર અને પરિવાર", children: "સંતાન અને શિક્ષણ", health: "આરોગ્ય અને રોજનો તણાવ", timing: "વર્તમાન કાળ" },
  kn: { marriage: "ಮದುವೆ ಮತ್ತು ಪಾಲುದಾರಿಕೆ", career: "ವೃತ್ತಿ ಮತ್ತು ಕೆಲಸ", wealth: "ಹಣ ಮತ್ತು ಲಾಭ", family: "ಮನೆ ಮತ್ತು ಕುಟುಂಬ", children: "ಮಕ್ಕಳು ಮತ್ತು ಶಿಕ್ಷಣ", health: "ಆರೋಗ್ಯ ಮತ್ತು ದೈನಂದಿನ ಒತ್ತಡ", timing: "ಪ್ರಸ್ತುತ ಕಾಲ" },
  ml: { marriage: "വിവാഹവും പങ്കാളിത്തവും", career: "തൊഴിലും ജോലിയും", wealth: "ധനവും ലാഭവും", family: "വീടും കുടുംബവും", children: "മക്കളും വിദ്യാഭ്യാസവും", health: "ആരോഗ്യവും ദൈനംദിന സമ്മർദവും", timing: "ഇപ്പോഴത്തെ കാലം" },
  or: { marriage: "ବିବାହ ଓ ସହଭାଗିତା", career: "ବୃତ୍ତି ଓ କାମ", wealth: "ଧନ ଓ ଲାଭ", family: "ଘର ଓ ପରିବାର", children: "ସନ୍ତାନ ଓ ଶିକ୍ଷା", health: "ସ୍ୱାସ୍ଥ୍ୟ ଓ ଦୈନନ୍ଦିନ ଚାପ", timing: "ବର୍ତ୍ତମାନ କାଳ" },
  pa: { marriage: "ਵਿਆਹ ਅਤੇ ਸਾਂਝ", career: "ਕਰੀਅਰ ਅਤੇ ਕੰਮ", wealth: "ਧਨ ਅਤੇ ਲਾਭ", family: "ਘਰ ਅਤੇ ਪਰਿਵਾਰ", children: "ਸੰਤਾਨ ਅਤੇ ਸਿੱਖਿਆ", health: "ਸਿਹਤ ਅਤੇ ਰੋਜ਼ਾਨਾ ਦਬਾਅ", timing: "ਮੌਜੂਦਾ ਕਾਲ" },
  as: { marriage: "বিবাহ আৰু অংশীদাৰিত্ব", career: "কেৰিয়াৰ আৰু কাম", wealth: "ধন আৰু লাভ", family: "ঘৰ আৰু পৰিয়াল", children: "সন্তান আৰু শিক্ষা", health: "স্বাস্থ্য আৰু দৈনন্দিন চাপ", timing: "বৰ্তমান কাল" },
  es: { marriage: "Matrimonio y pareja", career: "Carrera y trabajo", wealth: "Dinero y ganancias", family: "Hogar y familia", children: "Hijos y aprendizaje", health: "Salud y presión diaria", timing: "Periodo actual" },
  fr: { marriage: "Mariage et partenariat", career: "Carrière et travail", wealth: "Argent et gains", family: "Foyer et famille", children: "Enfants et apprentissage", health: "Santé et pression quotidienne", timing: "Période actuelle" },
  pt: { marriage: "Casamento e parceria", career: "Carreira e trabalho", wealth: "Dinheiro e ganhos", family: "Lar e família", children: "Filhos e aprendizado", health: "Saúde e pressão diária", timing: "Período atual" },
  de: { marriage: "Ehe und Partnerschaft", career: "Beruf und Arbeit", wealth: "Geld und Gewinn", family: "Zuhause und Familie", children: "Kinder und Lernen", health: "Gesundheit und täglicher Druck", timing: "Aktuelle Periode" },
  ar: { marriage: "الزواج والشراكة", career: "المهنة والعمل", wealth: "المال والمكاسب", family: "البيت والأسرة", children: "الأبناء والتعلم", health: "الصحة والضغط اليومي", timing: "الفترة الحالية" },
  zh: { marriage: "婚姻与伴侣", career: "事业与工作", wealth: "金钱与收益", family: "家庭与居所", children: "子女与学习", health: "健康与日常压力", timing: "当前时期" },
  ja: { marriage: "結婚とパートナーシップ", career: "仕事とキャリア", wealth: "お金と利益", family: "家庭と家族", children: "子どもと学び", health: "健康と日々の負担", timing: "現在の時期" },
  ru: { marriage: "Брак и партнёрство", career: "Карьера и работа", wealth: "Деньги и прибыль", family: "Дом и семья", children: "Дети и учёба", health: "Здоровье и ежедневная нагрузка", timing: "Текущий период" },
  id: { marriage: "Pernikahan dan kemitraan", career: "Karier dan kerja", wealth: "Uang dan keuntungan", family: "Rumah dan keluarga", children: "Anak dan belajar", health: "Kesehatan dan tekanan harian", timing: "Periode saat ini" },
};

export function lifeAreas(chart: Chart, locale: Locale = "en"): LifeArea[] {
  const reading = buildReading(chart, new Date(), locale);
  const moon = planet(chart, "Moon");
  const fifthLord = lordOf(chart, 5);
  const fourthLord = lordOf(chart, 4);
  const ninthLord = lordOf(chart, 9);

  return [
    {
      id: "marriage",
      title: AREA_TITLE[locale].marriage,
      summary: phrase(locale, "sumMarriage", {
        sign: signOf(locale, chart.houses[6].sign),
        venus: signOf(locale, planet(chart, "Venus").sign),
      }),
      lead: phrase(locale, "leadMarriage"),
      points: splitSentences(reading.marriage),
    },
    {
      id: "career",
      title: AREA_TITLE[locale].career,
      summary: phrase(locale, "sumCareer", { sign: signOf(locale, chart.houses[9].sign) }),
      lead: phrase(locale, "leadCareer"),
      points: splitSentences(reading.career),
    },
    {
      id: "wealth",
      title: AREA_TITLE[locale].wealth,
      summary: phrase(locale, "sumWealth", {
        second: signOf(locale, chart.houses[1].sign),
        eleventh: signOf(locale, chart.houses[10].sign),
      }),
      lead: phrase(locale, "leadWealth"),
      points: splitSentences(reading.wealth),
    },
    {
      id: "family",
      title: AREA_TITLE[locale].family,
      summary: phrase(locale, "sumFamily", {
        sign: signOf(locale, chart.houses[3].sign),
        moon: signOf(locale, moon.sign),
      }),
      lead: phrase(locale, "leadFamily"),
      points: [
        houseLine(chart, 4, locale),
        phrase(locale, "rFamily", {
          lord: grahaOf(locale, fourthLord.graha),
          house: fourthLord.house,
          sign: signOf(locale, moon.sign),
          moonHouse: moon.house,
        }),
        houseLine(chart, 9, locale),
        phrase(locale, "rNinth", {
          lord: grahaOf(locale, ninthLord.graha),
          house: ninthLord.house,
        }),
      ],
    },
    {
      id: "children",
      title: AREA_TITLE[locale].children,
      summary: phrase(locale, "sumChildren", { sign: signOf(locale, chart.houses[4].sign) }),
      lead: phrase(locale, "leadChildren"),
      points: [
        houseLine(chart, 5, locale),
        phrase(locale, "rChildrenLord", {
          lord: grahaOf(locale, fifthLord.graha),
          sign: signOf(locale, fifthLord.sign),
          house: fifthLord.house,
          jupiter: planet(chart, "Jupiter").house,
        }),
        phrase(locale, "rChildrenNote"),
      ],
    },
    {
      id: "health",
      title: AREA_TITLE[locale].health,
      summary: phrase(locale, "sumHealth", {
        lagna: signOf(locale, chart.lagnaSign),
        sign: signOf(locale, chart.houses[5].sign),
      }),
      lead: phrase(locale, "leadHealth"),
      points: splitSentences(reading.health),
    },
    {
      id: "timing",
      title: AREA_TITLE[locale].timing,
      summary: phrase(locale, "sumTiming", { lord: grahaOf(locale, chart.currentDasha.maha.lord) }),
      lead: phrase(locale, "leadTiming"),
      points: [reading.dasha, reading.transit],
    },
  ];
}

export function nakshatraBlurb(name: string, locale: Locale = "en"): string {
  const found = NAKSHATRAS.find((item) => item.name === name);
  if (!found) return "";
  return phrase(locale, "chatNakBlurb", {
    nakshatra: nakOf(locale, found.name),
    deity: found.deity,
    symbol: found.symbol,
    nature: nakshatraNature(locale, name),
  });
}

export function localizedYogas(chart: Chart, locale: Locale): { kind: "good" | "caution"; text: string }[] {
  const moon = planet(chart, "Moon");
  const jupiter = planet(chart, "Jupiter");
  const mars = planet(chart, "Mars");
  const sun = planet(chart, "Sun");
  const mercury = planet(chart, "Mercury");
  const houseFromMoon = ((jupiter.sign - moon.sign + 12) % 12) + 1;
  const yogas: { kind: "good" | "caution"; text: string }[] = [];
  if ([1, 4, 7, 10].includes(houseFromMoon)) yogas.push({ kind: "good", text: phrase(locale, "yogaGaja") });
  if ([1, 4, 7, 8, 12].includes(mars.house)) {
    yogas.push({ kind: "caution", text: phrase(locale, "yogaManglik", { house: mars.house }) });
  }
  if (sun.sign === mercury.sign) yogas.push({ kind: "good", text: phrase(locale, "yogaBudha") });
  if (chart.yogas.some((yoga) => yoga.startsWith("Kaal Sarpa"))) {
    yogas.push({ kind: "caution", text: phrase(locale, "yogaKaal") });
  }
  const lagnaLord = RASHIS[chart.lagnaSign].lord;
  const lord = chart.planets.find((item) => item.graha === lagnaLord);
  if (lord && [1, 4, 5, 7, 9, 10].includes(lord.house)) {
    yogas.push({
      kind: "good",
      text: phrase(locale, "yogaLagnaLord", { lord: grahaOf(locale, lagnaLord), house: lord.house }),
    });
  }
  return yogas;
}

export function localizedNotes(chart: Chart, locale: Locale): string[] {
  const notes = [
    phrase(locale, "noteSidereal"),
    phrase(locale, "noteNodes"),
    phrase(locale, "noteAyan", { ayanamsa: chart.ayanamsa.toFixed(4) }),
  ];
  if (chart.input.timeUnknown) notes.push(phrase(locale, "noteTimeChart"));
  return notes;
}

export function localizedSummary(chart: Chart, locale: Locale): string {
  return phrase(locale, "summaryLine", {
    name: chart.input.name || phrase(locale, "native"),
    lagna: signOf(locale, chart.lagnaSign),
    rashi: signOf(locale, chart.moonSign),
    nakshatra: nakOf(locale, chart.moonNakshatra),
    pada: chart.moonPada,
  });
}
