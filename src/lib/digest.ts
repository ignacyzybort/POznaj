import type { PrismaClient } from "@prisma/client";
import {
  addDaysToKey,
  dayStartUtc,
  diversifyFeed,
  isCancelledEvent,
  isFreeEvent,
  weekendRange,
  warsawDayKey,
  type FeedEventLike,
} from "./feed";
import { isEmailConfigured, sendEmail } from "./email";
import { unsubscribeToken } from "./reminders";
import { formatWarsaw } from "./warsaw-time";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://po-znaj.pl";
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const PREVIEW_LIMIT = 5;

export interface DigestEvent extends FeedEventLike {
  placeName: string;
  district: string;
  time?: string | null;
  imageUrl?: string | null;
}

export interface DigestPreferences {
  categories: string[];
  district?: string | null;
  savedIds: Set<string>;
}

export interface DigestUser {
  id: string;
  email: string;
  name: string | null;
  district: string | null;
  preferredCategories: string[];
}

/** True on the Polish Friday, regardless of the server timezone. */
export function isDigestDay(now: Date): boolean {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Warsaw",
    weekday: "short",
  }).format(now) === "Fri";
}

/** Current hour in Warsaw (0–23), so the send can be pinned to local time. */
export function warsawHour(now: Date): number {
  return Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Warsaw",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(now)
  );
}

/**
 * True from 08:00 Warsaw onwards. The workflow fires at both 06:00 and 07:00
 * UTC on Friday, which is 08:00 in CEST and CET respectively; the earlier run
 * is a no-op in winter and the later one is deduplicated in summer by the
 * `WEEKEND_DIGEST` send log. There is deliberately no upper bound so a delayed
 * GitHub runner still delivers that week.
 */
export function isDigestHour(now: Date): boolean {
  return warsawHour(now) >= 8;
}

/** "11 grudnia – 13 grudnia" for the current weekend. */
export function weekendLabel(now: Date): string {
  const { from, to } = weekendRange(now);
  const start = formatWarsaw(dayStartUtc(from), { day: "numeric", month: "long" });
  const end = formatWarsaw(dayStartUtc(to), { day: "numeric", month: "long" });
  return `${start} – ${end}`;
}

/**
 * "pt, 11 gru, 19:00" — a compact one-line date for the e-mail.
 *
 * Running exhibitions and festivals must not be labelled with their opening
 * date: "pon., 19 paź" reads as a past event. Mirror relWhen() from the site
 * and say "Trwa do 8 lut" instead. `now` is passed in so a digest built for a
 * given send time renders deterministically.
 */
export function digestEventWhen(event: DigestEvent, now = new Date()): string {
  const start = new Date(event.startDate);
  const end = new Date(event.endDate);
  if (start.getTime() <= now.getTime() && end.getTime() >= now.getTime()) {
    return `Trwa do ${formatWarsaw(end, { day: "numeric", month: "short" })}`;
  }

  const date = formatWarsaw(start, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const time = event.time?.split(",")[0]?.trim();
  return time ? `${date}, ${time}` : date;
}

/**
 * Rank the weekend pool for one person: their categories first, then their
 * district, free entries, and the general city score. Saved events are left out
 * because they already appear under "Twoje plany".
 */
export function rankWeekendDigestEvents(
  events: DigestEvent[],
  preferences: DigestPreferences,
  limit = PREVIEW_LIMIT
): DigestEvent[] {
  const scored = events
    .filter((event) => !preferences.savedIds.has(event.id) && !isCancelledEvent(event))
    .map((event) => ({
      ...event,
      score:
        event.score +
        (preferences.categories.includes(event.category) ? 30 : 0) +
        (preferences.district && event.district === preferences.district ? 10 : 0) +
        (isFreeEvent(event) ? 5 : 0),
    }))
    .sort(
      (a, b) =>
        b.score - a.score || new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
    );

  return diversifyFeed(scored, { window: limit }).slice(0, limit);
}

function plural(count: number, one: string, few: string, many: string): string {
  if (count === 1) return one;
  const last = count % 10;
  const tens = count % 100;
  if (last >= 2 && last <= 4 && (tens < 12 || tens > 14)) return few;
  return many;
}

export function digestSubject(count: number): string {
  return `Weekend w Poznaniu: ${count} ${plural(count, "pomysł", "pomysły", "pomysłów")}`;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}

function eventUrl(id: string, appUrl: string): string {
  return `${appUrl}/event/${encodeURIComponent(id)}`;
}

function eventRow(event: DigestEvent, appUrl: string, now: Date): string {
  const place = event.placeName ? ` · ${escapeHtml(event.placeName)}` : "";
  return `<tr><td style="padding:14px 0;border-top:1px solid #E7E3D8">
    <a href="${eventUrl(event.id, appUrl)}" style="font-size:17px;line-height:1.35;font-weight:600;color:#14130F;text-decoration:none">${escapeHtml(event.title)}</a>
    <div style="margin-top:4px;font-size:13px;line-height:1.5;color:#6B675C">${digestEventWhen(event, now)}${place}</div>
  </td></tr>`;
}

export interface WeekendDigestContent {
  subject: string;
  html: string;
  text: string;
}

export function buildWeekendDigest(params: {
  now: Date;
  plans: DigestEvent[];
  picks: DigestEvent[];
  unsubscribeUrl: string;
  appUrl?: string;
  userName?: string | null;
}): WeekendDigestContent {
  const appUrl = params.appUrl ?? APP_URL;
  const label = weekendLabel(params.now);
  const total = params.plans.length + params.picks.length;
  const subject = digestSubject(total);
  const greeting = params.userName ? `Cześć ${params.userName}!` : "Cześć!";

  const textBlocks = [
    greeting,
    "",
    `Twój weekend w Poznaniu: ${label}`,
  ];

  if (params.plans.length > 0) {
    textBlocks.push("", "TWOJE PLANY", ...params.plans.map(
      (event) => `- ${event.title}\n  ${digestEventWhen(event, params.now)} · ${event.placeName}\n  ${eventUrl(event.id, appUrl)}`
    ));
  }

  if (params.picks.length > 0) {
    textBlocks.push("", "WARTO ZOBACZYĆ", ...params.picks.map(
      (event) => `- ${event.title}\n  ${digestEventWhen(event, params.now)} · ${event.placeName}\n  ${eventUrl(event.id, appUrl)}`
    ));
  }

  textBlocks.push(
    "",
    `Cały weekend: ${appUrl}/weekend`,
    "",
    `Nie chcesz już tych wiadomości? ${params.unsubscribeUrl}`
  );

  const plansHtml = params.plans.length > 0
    ? `<tr><td style="padding:24px 28px 0">
        <div style="font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#6B675C">Twoje plany</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${params.plans.map((event) => eventRow(event, appUrl, params.now)).join("")}</table>
      </td></tr>`
    : "";

  const picksHtml = params.picks.length > 0
    ? `<tr><td style="padding:24px 28px 0">
        <div style="font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#6B675C">Warto zobaczyć</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${params.picks.map((event) => eventRow(event, appUrl, params.now)).join("")}</table>
      </td></tr>`
    : "";

  const html = `<!doctype html>
<html lang="pl">
  <body style="margin:0;padding:0;background:#FDFCF8;color:#14130F;font-family:Inter,Arial,sans-serif">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FDFCF8;padding:32px 16px">
      <tr><td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #E7E3D8">
          <tr><td style="padding:28px 28px 8px">
            <div style="font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#6B675C">POznaj · weekend</div>
            <h1 style="margin:10px 0 0;font-family:Georgia,serif;font-size:30px;line-height:1.15;color:#14130F">Twój weekend w Poznaniu</h1>
            <p style="margin:8px 0 0;font-size:15px;line-height:1.5;color:#6B675C">${label}</p>
          </td></tr>
          ${plansHtml}
          ${picksHtml}
          <tr><td style="padding:24px 28px 28px">
            <a href="${appUrl}/weekend" style="display:inline-block;background:#3D5A40;color:#ffffff;text-decoration:none;padding:12px 20px;font-size:15px;font-weight:600">Zobacz cały weekend</a>
          </td></tr>
          <tr><td style="padding:0 28px 24px">
            <p style="margin:0;font-size:12px;line-height:1.5;color:#6B675C">Dostajesz tę wiadomość, bo masz włączone e-maile o wydarzeniach. <a href="${params.unsubscribeUrl}" style="color:#6B675C">Wyłącz e-maile</a>.</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;

  return { subject, html, text: textBlocks.join("\n") };
}

function overlapsWeekend(event: { startDate: Date; endDate: Date }, from: string, to: string): boolean {
  return warsawDayKey(event.startDate) <= to && warsawDayKey(event.endDate) >= from;
}

interface DigestEventRow {
  id: string;
  title: string;
  description: string | null;
  startDate: Date;
  endDate: Date;
  time: string | null;
  placeName: string;
  district: string;
  category: string;
  score: number;
  price: string | null;
}

function toDigestEvent(event: DigestEventRow): DigestEvent {
  return {
    id: event.id,
    title: event.title,
    description: event.description,
    startDate: event.startDate.toISOString(),
    endDate: event.endDate.toISOString(),
    time: event.time,
    placeName: event.placeName,
    district: event.district,
    category: event.category,
    score: event.score,
    price: event.price,
  };
}

const EVENT_SELECT = {
  id: true,
  title: true,
  description: true,
  startDate: true,
  endDate: true,
  time: true,
  placeName: true,
  district: true,
  category: true,
  score: true,
  price: true,
} as const;

export async function getUserWeekendDigest(
  prisma: PrismaClient,
  user: DigestUser,
  now: Date
): Promise<{ plans: DigestEvent[]; picks: DigestEvent[] }> {
  const { from, to } = weekendRange(now);

  const [rows, attendance] = await Promise.all([
    prisma.event.findMany({
      where: {
        endDate: { gte: dayStartUtc(from) },
        startDate: { lte: dayStartUtc(addDaysToKey(to, 1)) },
      },
      select: EVENT_SELECT,
      orderBy: [{ score: "desc" }, { startDate: "asc" }],
      take: 600,
    }),
    prisma.attendance.findMany({
      where: { userId: user.id },
      select: {
        status: true,
        event: { select: EVENT_SELECT },
      },
    }),
  ]);

  const savedEvents = attendance.map((row) => ({ status: row.status, event: row.event }));
  const savedIds = new Set(savedEvents.map((row) => row.event.id));
  const interests = new Set(savedEvents.map((row) => row.event.category));

  const plans = savedEvents
    .filter((row) => overlapsWeekend(row.event, from, to))
    .filter((row) => !isCancelledEvent({ title: row.event.title, description: row.event.description }))
    .sort((a, b) => {
      if ((a.status === "GOING") !== (b.status === "GOING")) return a.status === "GOING" ? -1 : 1;
      return a.event.startDate.getTime() - b.event.startDate.getTime();
    })
    .slice(0, 3)
    .map((row) => toDigestEvent(row.event));

  const picks = rankWeekendDigestEvents(
    rows.map(toDigestEvent),
    {
      categories: [...new Set([...user.preferredCategories, ...interests])],
      district: user.district,
      savedIds,
    },
    PREVIEW_LIMIT
  );

  return { plans, picks };
}

function digestUnsubscribeUrl(userId: string, appUrl: string): string {
  return `${appUrl}/api/reminders/unsubscribe?token=${encodeURIComponent(unsubscribeToken(userId))}`;
}

export async function buildUserWeekendDigest(
  prisma: PrismaClient,
  user: DigestUser,
  now: Date,
  appUrl = APP_URL
): Promise<WeekendDigestContent> {
  const { plans, picks } = await getUserWeekendDigest(prisma, user, now);
  return buildWeekendDigest({
    now,
    plans,
    picks,
    unsubscribeUrl: digestUnsubscribeUrl(user.id, appUrl),
    appUrl,
    userName: user.name,
  });
}

export type DigestRunResult = {
  checked: number;
  sent: number;
  skipped: number;
  failed: number;
  dryRun: boolean;
  previews: Array<{
    email: string;
    subject: string;
    plans: string[];
    picks: string[];
    text: string;
  }>;
};

/**
 * Send the Friday weekend digest to everyone with e-mail updates enabled.
 *
 * - Only runs on Friday in Europe/Warsaw unless `force` is set.
 * - Skips users who already got a digest in the last 7 days, tracked with a
 *   `WEEKEND_DIGEST` notification (no extra schema needed).
 * - `dryRun` builds and returns the previews without sending anything.
 */
export async function sendWeekendDigests(
  prisma: PrismaClient,
  options: { now?: Date; dryRun?: boolean; force?: boolean; appUrl?: string } = {}
): Promise<DigestRunResult> {
  const now = options.now ?? new Date();
  const dryRun = options.dryRun === true;
  const result: DigestRunResult = {
    checked: 0,
    sent: 0,
    skipped: 0,
    failed: 0,
    dryRun,
    previews: [],
  };

  if (!dryRun && !options.force && (!isDigestDay(now) || !isDigestHour(now))) {
    return result;
  }

  const users = await prisma.user.findMany({
    where: { email: { not: null }, emailReminders: true },
    select: {
      id: true,
      email: true,
      name: true,
      district: true,
      preferredCategories: true,
    },
  });
  result.checked = users.length;

  const recent = await prisma.notification.findMany({
    where: {
      type: "WEEKEND_DIGEST",
      createdAt: { gte: new Date(now.getTime() - WEEK_MS) },
    },
    select: { userId: true },
  });
  const alreadySent = new Set(recent.map((row) => row.userId));

  for (const user of users) {
    if (!user.email || alreadySent.has(user.id) || /@example\.(test|com)$/i.test(user.email)) {
      result.skipped++;
      continue;
    }

    const data = await getUserWeekendDigest(prisma, user as DigestUser, now);
    if (data.plans.length === 0 && data.picks.length === 0) {
      result.skipped++;
      continue;
    }

    const content = buildWeekendDigest({
      now,
      plans: data.plans,
      picks: data.picks,
      unsubscribeUrl: digestUnsubscribeUrl(user.id, options.appUrl ?? APP_URL),
      appUrl: options.appUrl,
      userName: user.name,
    });

    if (dryRun) {
      result.previews.push({
        email: user.email,
        subject: content.subject,
        plans: data.plans.map((event) => event.title),
        picks: data.picks.map((event) => event.title),
        text: content.text,
      });
      result.sent++;
      continue;
    }

    if (!isEmailConfigured()) {
      result.failed++;
      continue;
    }

    const sent = await sendEmail({
      to: user.email,
      subject: content.subject,
      html: content.html,
      text: content.text,
      headers: {
        "List-Unsubscribe": `<${digestUnsubscribeUrl(user.id, options.appUrl ?? APP_URL)}>`,
      },
    });

    if (!sent) {
      result.failed++;
      continue;
    }

    await prisma.notification.create({
      data: {
        userId: user.id,
        type: "WEEKEND_DIGEST",
        title: "Weekend w Poznaniu",
        body: "Przegląd weekendowych wydarzeń wysłany e-mailem.",
      },
    });
    result.sent++;
  }

  return result;
}
