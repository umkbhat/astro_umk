"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocale } from "@/components/locale-provider";
import { grahaName } from "@/lib/i18n/terms";
import type { Chart } from "@/lib/jyotish/chart";
import { formatPeriodDate } from "@/lib/jyotish/dasha";
import {
  birthTimeCheck,
  dailyReading,
  dashaCountdown,
  dateForPerson,
  manglikOf,
  nakshatraDay,
  nameStartsWithSound,
  namakaranSound,
  nextEclipse,
  saturnWatch,
} from "@/lib/jyotish/insights";
import { ymdInZone } from "@/lib/jyotish/time";

export function InsightPanels({ chart, paid }: { chart: Chart; paid: boolean }) {
  const { locale, tx } = useLocale();
  const now = new Date();
  const daily = dailyReading(chart, now, locale);
  const saturn = saturnWatch(chart, now, locale);
  const manglik = manglikOf(chart);
  const sound = namakaranSound(chart);
  const shifts = birthTimeCheck(chart, locale);
  const starDay = nakshatraDay(chart, now, locale);
  const countdown = dashaCountdown(chart, now);
  const eclipse = nextEclipse(chart, now, locale);
  const [date, setDate] = useState(() => {
    const today = ymdInZone(now, chart.input.timeZone);
    return `${today.year}-${String(today.month).padStart(2, "0")}-${String(today.day).padStart(2, "0")}`;
  });
  const [checked, setChecked] = useState<ReturnType<typeof dateForPerson> | null>(null);
  const [shareNote, setShareNote] = useState("");
  const [proposedName, setProposedName] = useState("");
  const [nameFits, setNameFits] = useState<boolean | null>(null);

  return (
    <div className="space-y-3">
      <article className="naksha-card rounded-3xl p-4">
        <p className="text-[11px] tracking-[0.16em] text-[#d4b483] uppercase">{tx("countdownTitle")}</p>
        {countdown.antarLord && countdown.antarDays !== null && countdown.antarEnd ? (
          <p className="mt-2 text-sm leading-6">
            {countdown.antarDays === 0
              ? tx("countdownAntarToday", { lord: grahaName(locale, countdown.antarLord) })
              : tx("countdownAntar", {
                  lord: grahaName(locale, countdown.antarLord),
                  days: countdown.antarDays,
                  date: formatPeriodDate(countdown.antarEnd, locale),
                  next: countdown.nextAntarLord ? grahaName(locale, countdown.nextAntarLord) : "—",
                })}
          </p>
        ) : null}
        {countdown.pratyantarLord && countdown.pratyantarDays !== null && countdown.pratyantarEnd ? (
          <p className="mt-1 text-sm leading-6 text-[#d9cbb8]">
            {countdown.pratyantarDays === 0
              ? tx("countdownPratyantarToday", { lord: grahaName(locale, countdown.pratyantarLord) })
              : tx("countdownPratyantar", {
                  lord: grahaName(locale, countdown.pratyantarLord),
                  days: countdown.pratyantarDays,
                  date: formatPeriodDate(countdown.pratyantarEnd, locale),
                  next: countdown.nextPratyantarLord ? grahaName(locale, countdown.nextPratyantarLord) : "—",
                })}
          </p>
        ) : null}
      </article>

      <article className="naksha-card rounded-3xl p-4">
        <p className="text-[11px] tracking-[0.16em] text-[#d4b483] uppercase">{tx("nakshatraDayTitle")}</p>
        <p className="mt-2 text-sm leading-6">
          {starDay.today
            ? tx("nakshatraDayToday", { nakshatra: starDay.nakshatra, leave: starDay.leave })
            : tx("nakshatraDayNext", { nakshatra: starDay.nakshatra, enter: starDay.enter })}
        </p>
        <p className="mt-1 text-sm leading-6 text-[#d9cbb8]">{tx("nakshatraDayNote")}</p>
      </article>

      <article className="naksha-card rounded-3xl p-4">
        <p className="text-[11px] tracking-[0.16em] text-[#d4b483] uppercase">{tx("eclipseTitle")}</p>
        <p className="mt-2 text-sm leading-6">
          {tx("eclipseLine", {
            kind: eclipse.kind,
            type: eclipse.type,
            date: eclipse.when,
            sign: eclipse.sign,
            moonHouse: eclipse.moonHouse,
            lagnaHouse: eclipse.lagnaHouse,
          })}
        </p>
      </article>

      <article className="naksha-card rounded-3xl p-4">
        <p className="text-[11px] tracking-[0.16em] text-[#d4b483] uppercase">{tx("dailyTitle")}</p>
        <p className="mt-2 text-sm leading-6">
          {tx("dailyLine", {
            rashi: daily.moonSign,
            moon: daily.transitMoon,
            nakshatra: daily.nakshatra,
            tara: daily.tara,
            house: daily.house,
          })}
        </p>
        <p className="mt-2 text-sm leading-6 text-[#d9cbb8]">{daily.favourable ? tx("dailyGood") : tx("dailyCare")}</p>
      </article>

      <article className="naksha-card rounded-3xl p-4">
        <p className="text-[11px] tracking-[0.16em] text-[#d4b483] uppercase">{tx("sadeTitle")}</p>
        <p className="mt-2 text-sm leading-6">
          {saturn.kind === "sade"
            ? tx("sadeOn", { sign: saturn.sign, phase: saturn.phase ?? "" })
            : saturn.kind === "dhaiya"
              ? tx("dhaiyaOn", { sign: saturn.sign, house: saturn.house })
              : tx("sadeOff", { sign: saturn.sign })}
        </p>
        {saturn.until ? (
          <p className="mt-1 text-sm text-[#d9cbb8]">{tx("sadeUntil", { date: formatPeriodDate(saturn.until, locale) })}</p>
        ) : null}
      </article>

      <article className="naksha-card rounded-3xl p-4">
        <p className="text-[11px] tracking-[0.16em] text-[#d4b483] uppercase">{tx("namakaranTitle")}</p>
        <p className="mt-2 text-sm leading-6">
          {tx("namakaranLine", { nakshatra: chart.moonNakshatra, pada: chart.moonPada, sound })}
        </p>
        <div className="mt-3 flex gap-2">
          <Input
            value={proposedName}
            onChange={(event) => {
              setProposedName(event.target.value);
              setNameFits(null);
            }}
            placeholder={tx("nameCheckPlaceholder")}
            className="h-11 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
          />
          <Button
            type="button"
            className="h-11 bg-[#d4b483] text-[#1a1424] hover:bg-[#e4c89a]"
            onClick={() => setNameFits(nameStartsWithSound(proposedName, sound))}
          >
            {tx("nameCheckRun")}
          </Button>
        </div>
        {nameFits !== null ? (
          <p className="mt-2 text-sm leading-6 text-[#d9cbb8]">
            {nameFits ? tx("nameCheckYes", { sound }) : tx("nameCheckNo", { sound })}
          </p>
        ) : null}
      </article>

      <article className="naksha-card rounded-3xl p-4">
        <p className="text-[11px] tracking-[0.16em] text-[#d4b483] uppercase">{tx("birthCheckTitle")}</p>
        <p className="mt-2 text-sm leading-6 text-[#d9cbb8]">
          {chart.input.timeUnknown ? tx("birthCheckUnknown") : tx("birthCheckLead")}
        </p>
        <ul className="mt-2 space-y-1 text-sm leading-6">
          {shifts.map((shift) => (
            <li key={shift.label}>
              {shift.label}: {tx("lagna")} {shift.lagna}, {tx("rashi")} {shift.moon}, {shift.nakshatra}.{" "}
              {shift.sameLagna && shift.sameMoon ? tx("birthCheckStable") : tx("birthCheckChanged")}
            </li>
          ))}
        </ul>
      </article>

      {paid ? (
        <article className="naksha-card rounded-3xl p-4">
          <p className="text-[11px] tracking-[0.16em] text-[#d4b483] uppercase">{tx("manglikTitle")}</p>
          <p className="mt-2 text-sm leading-6">
            {manglik.manglik ? tx("manglikYes", { house: manglik.house }) : tx("manglikNo", { house: manglik.house })}
          </p>
        </article>
      ) : (
        <p className="text-sm text-[#d9cbb8]">{tx("manglikLocked")}</p>
      )}

      <article className="naksha-card rounded-3xl p-4">
        <p className="text-[11px] tracking-[0.16em] text-[#d4b483] uppercase">{tx("dateCheckTitle")}</p>
        <div className="mt-3 flex gap-2">
          <Input
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="h-11 border-[#d4b483]/30 bg-[#1a1424] text-[#f4efe6]"
          />
          <Button
            type="button"
            className="h-11 bg-[#d4b483] text-[#1a1424] hover:bg-[#e4c89a]"
            disabled={!paid}
            onClick={() => setChecked(dateForPerson(chart, date, locale))}
          >
            {paid ? tx("dateCheckRun") : tx("subscribersOnly")}
          </Button>
        </div>
        {!paid ? <p className="mt-2 text-sm text-[#d9cbb8]">{tx("subscribersOnlyNote")}</p> : null}
        {checked ? (
          <div className="mt-3 space-y-1 text-sm leading-6">
            <p>{checked.suits ? tx("dateCheckGood") : tx("dateCheckCare")}</p>
            {checked.review.notes.map((note) => (
              <p key={note} className="text-[#d9cbb8]">
                {note}
              </p>
            ))}
            <p className="text-[#d9cbb8]">
              {tx("dateCheckPeriod", {
                maha: grahaName(locale, chart.currentDasha.maha.lord),
                antar: chart.currentDasha.antar ? grahaName(locale, chart.currentDasha.antar.lord) : "—",
              })}
            </p>
          </div>
        ) : null}
      </article>

      <Button
        type="button"
        variant="outline"
        className="h-11 w-full border-[#d4b483]/40 bg-transparent text-[#f7f1e8]"
        onClick={() => {
          void shareKundli(chart).then(
            () => setShareNote(tx("shareReady")),
            () => setShareNote(tx("shareFailed")),
          );
        }}
      >
        {tx("shareKundli")}
      </Button>
      {shareNote ? <p className="text-sm text-[#d9cbb8]">{shareNote}</p> : null}
    </div>
  );
}

async function shareKundli(chart: Chart) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("share");
  ctx.fillStyle = "#1a1224";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#d4b483";
  ctx.font = "28px Georgia, serif";
  ctx.fillText("GRAHALIPI", 72, 90);
  ctx.fillStyle = "#f7f1e8";
  ctx.font = "64px Georgia, serif";
  ctx.fillText(chart.input.name, 72, 170);
  ctx.font = "32px sans-serif";
  ctx.fillStyle = "#d9cbb8";
  ctx.fillText(`${chart.input.date}  ${chart.input.timeUnknown ? "time unknown" : chart.input.time}`, 72, 230);
  ctx.fillText(chart.input.placeName, 72, 278);
  ctx.fillStyle = "#f7f1e8";
  ctx.fillText(`Lagna  ${chart.lagnaName}  ${chart.lagnaDegree}`, 72, 360);
  ctx.fillText(`Moon  ${chart.moonSignName}  ${chart.moonNakshatra} pada ${chart.moonPada}`, 72, 410);
  drawChart(ctx, chart);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("share");
  const file = new File([blob], `${chart.input.name || "kundli"}.png`, { type: "image/png" });
  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: chart.input.name, text: `${chart.input.name} kundli` });
    return;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = file.name;
  link.click();
  URL.revokeObjectURL(link.href);
}

function drawChart(ctx: CanvasRenderingContext2D, chart: Chart) {
  const left = 140;
  const top = 480;
  const size = 800;
  ctx.strokeStyle = "#d4b483";
  ctx.lineWidth = 3;
  ctx.strokeRect(left, top, size, size);
  ctx.beginPath();
  ctx.moveTo(left, top);
  ctx.lineTo(left + size, top + size);
  ctx.moveTo(left + size, top);
  ctx.lineTo(left, top + size);
  ctx.moveTo(left + size / 2, top);
  ctx.lineTo(left + size, top + size / 2);
  ctx.lineTo(left + size / 2, top + size);
  ctx.lineTo(left, top + size / 2);
  ctx.closePath();
  ctx.stroke();
  const anchors = [
    [400, 195],
    [195, 105],
    [105, 215],
    [195, 400],
    [105, 585],
    [195, 695],
    [400, 605],
    [605, 695],
    [695, 585],
    [605, 400],
    [695, 215],
    [605, 105],
  ];
  ctx.textAlign = "center";
  chart.houses.forEach((house, index) => {
    const [x, y] = anchors[index];
    ctx.fillStyle = "#d4b483";
    ctx.font = "26px Georgia, serif";
    ctx.fillText(house.signName.slice(0, 3), left + x, top + y - 16);
    ctx.fillStyle = "#f7f1e8";
    ctx.font = "24px sans-serif";
    ctx.fillText(house.occupants.map((graha) => graha.slice(0, 2)).join(" ") || "·", left + x, top + y + 16);
  });
  ctx.textAlign = "left";
}
