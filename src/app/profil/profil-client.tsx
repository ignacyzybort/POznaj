"use client";

import { signOut } from "next-auth/react";
import { useState, useEffect } from "react";
import type { CSSProperties } from "react";
import Link from "next/link";
import { getCsrfToken } from "@/lib/csrf";
import PassportCard from "@/components/passport-card";
import StreakCard from "@/components/streak-card";
import VibeQuiz from "@/components/vibe-quiz";
import YearInReview from "@/components/year-in-review";
import PassportBooklet from "@/components/passport-booklet";
import InviteModal from "@/components/invite-modal";
import EditProfile from "@/components/edit-profile";
import Toast from "@/components/toast";
import { districts } from "@/lib/data";
import {
  SettingsIcon,
  EditIcon,
  SparkIcon,
  BellIcon,
  SunIcon,
  MoonIcon,
  MapIcon,
  CalIcon,
  UsersIcon,
  FireIcon,
  CheckIcon,
  ArrowIcon,
  PassportIcon,
} from "@/components/icons";
import { CHALLENGES, computeStreaks } from "@/lib/challenges";

const COVER_GRADIENTS = [
  "linear-gradient(135deg, var(--c-muzyka), #FFB627)",
  "linear-gradient(135deg, var(--c-kino), var(--c-muzyka))",
  "linear-gradient(135deg, var(--c-sztuka), #06B6D4)",
  "linear-gradient(135deg, #C8FF2E, var(--sage))",
  "linear-gradient(135deg, var(--c-teatr), var(--c-sztuka))",
  "linear-gradient(135deg, var(--c-warsztaty), var(--c-teatr))",
  "linear-gradient(135deg, var(--c-konferencje), var(--c-kino))",
];
const COLORS = ["#FF3D7F", "#6E3DFF", "#2860FF", "#C8FF2E", "#FF6B2C", "#E89A6B", "#FFB627"];
const MONTHS_SHORT = ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"];
const MONTHS_NOM = ["styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień"];

// "Inny" is the catch-all bucket (labelled "Poznań"), not one of the six
// passport districts — counting it would let the progress read 7/6.
const REAL_DISTRICTS = districts.filter((d) => d.value !== "Inny");

function timeAgo(d: Date, now: number): string {
  const mins = Math.floor((now - d.getTime()) / 60000);
  if (mins < 1) return "przed chwilą";
  if (mins < 60) return `${mins} min temu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} godz temu`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} dni temu`;
  return `${Math.floor(days / 7)} tyg temu`;
}

const BADGE_TIERS = [
  { min: 0, title: "Nowicjusz" },
  { min: 5, title: "Odkrywca" },
  { min: 15, title: "Bywalec" },
  { min: 30, title: "Stały bywalec" },
  { min: 60, title: "Legenda Poznania" },
];

function getBadgeInfo(count: number) {
  let idx = 0;
  for (let i = 0; i < BADGE_TIERS.length; i++) {
    if (count >= BADGE_TIERS[i].min) idx = i;
  }
  const next = BADGE_TIERS[idx + 1] ?? null;
  return {
    title: BADGE_TIERS[idx].title,
    next: next?.title ?? null,
    remaining: next ? next.min - count : 0,
  };
}

const CHALLENGE_ICONS: Record<string, React.ReactNode> = {
  leaf: <SunIcon size={16} />,
  ticket: <SparkIcon size={16} />,
  moon: <MoonIcon size={16} />,
  party: <SparkIcon size={16} />,
  palette: <SparkIcon size={16} />,
  compass: <MapIcon size={16} />,
  calendar: <CalIcon size={16} />,
  owl: <MoonIcon size={16} />,
  users: <UsersIcon size={16} />,
  trophy: <FireIcon size={16} />,
  mask: <SparkIcon size={16} />,
  map: <MapIcon size={16} />,
  date: <CalIcon size={16} />,
  tree: <SunIcon size={16} />,
};

const iconBtn: CSSProperties = {
  width: 44,
  height: 44,
  borderRadius: 99,
  border: 0,
  background: "var(--bg-soft)",
  color: "var(--ink)",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  textDecoration: "none",
};

export type InitialProfile = {
  now: string;
  user: {
    id: string;
    name: string | null;
    handle: string | null;
    bio: string | null;
    district: string | null;
    image: string | null;
    coverImage: string | null;
    createdAt: string;
    friendCount: number;
    _count: { attendance: number; sentFriendships: number };
  };
  attendance: { id: string; status: string; timeSlot: string | null; event: { id: string; title: string; placeName: string; startDate: string; category: string; district: string; imageUrl: string | null; outdoor: boolean; vibes: string[] } }[];
  friends: { id: string; name: string | null }[];
  activities: { id: string; type: string; createdAt: string; user: { id: string; name: string | null; image: string | null }; event: { id: string; title: string; startDate: string; category: string } }[];
  notifications: { id: string; eventId: string | null; type: string; title: string; body: string | null; createdAt: string }[];
  requests: { id: string; senderId: string; senderName: string; createdAt: string }[];
  challenges: { challengeKey: string; tier: string; progress: number; maxProgress: number; done: boolean; completedAt: string | null; resetAt: string }[];
};

type PendingReq = InitialProfile["requests"][number];

export default function ProfilClient({ initial }: { initial: InitialProfile }) {
  const [userData, setUserData] = useState(initial.user);
  const [friendCount, setFriendCount] = useState(initial.user.friendCount);
  const [attendanceData, setAttendanceData] = useState(initial.attendance);
  const [friendsList, setFriendsList] = useState(
    initial.friends.slice(0, 5).map((x, i) => ({
      id: x.id,
      name: x.name ?? "Znajomy",
      color: COLORS[i % COLORS.length],
    })),
  );
  const [activities, setActivities] = useState(initial.activities);
  const [notifs, setNotifs] = useState(initial.notifications);
  const [pendingReqs, setPendingReqs] = useState(initial.requests);
  const [challengeTab, setChallengeTab] = useState<"daily" | "weekly" | "monthly">("weekly");

  const [showQuiz, setShowQuiz] = useState(false);
  const [yirOpen, setYirOpen] = useState(false);
  const [passportOpen, setPassportOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const fetchNotifs = () => {
    fetch("/api/notifications").then((r) => r.json()).then((d) => {
      setNotifs(d.notifications ?? []);
      setPendingReqs(d.requests ?? []);
    }).catch((e) => console.error("notifs refetch failed", e));
  };

  // Re-fetch after profile edits / refresh triggers (skip initial mount).
  useEffect(() => {
    if (refreshKey === 0) return;
    const ctrl = new AbortController();
    Promise.all([
      fetch("/api/friends", { signal: ctrl.signal }).then((r) => r.json()).then((d) => {
        const list = d.friends ?? [];
        setFriendCount(list.length);
        setFriendsList(list.slice(0, 5).map((x: { id: string; name?: string | null }, i: number) => ({
          id: x.id, name: x.name ?? "Znajomy", color: COLORS[i % COLORS.length],
        })));
      }),
      fetch("/api/user/preferences", { signal: ctrl.signal }).then((r) => r.json()).then((d) => {
        if (d.user) setUserData((prev) => ({ ...prev, ...d.user }));
      }),
      fetch("/api/attendance", { signal: ctrl.signal }).then((r) => r.json()).then((d) => {
        setAttendanceData(d.attendance ?? []);
      }),
      fetch("/api/activities", { signal: ctrl.signal }).then((r) => r.json()).then((d) => {
        setActivities(d.activities ?? []);
      }),
    ]).catch((e) => {
      if (e?.name === "AbortError") return;
      console.error("profile refetch failed", e);
    });
    return () => ctrl.abort();
  }, [refreshKey]);

  const [nowMs] = useState(() => new Date(initial.now).getTime());
  const now = new Date(nowMs);
  const currentYear = now.getFullYear();

  const goingItems = attendanceData.filter((a) => a.status === "GOING");
  // "Visited" means the event already started — future GOING rows are plans,
  // not passport stamps / wrapped history (audit: future events were counted).
  const attendedItems = goingItems.filter(
    (a) => a.event?.startDate && new Date(a.event.startDate).getTime() <= nowMs,
  );
  const plannedItems = goingItems.filter(
    (a) => a.event?.startDate && new Date(a.event.startDate).getTime() > nowMs,
  );
  const goingYear = attendedItems.filter((a) => a.event?.startDate && new Date(a.event.startDate).getFullYear() === currentYear);
  const savedYear = attendanceData.filter((a) => a.status === "SAVED" && a.event?.startDate && new Date(a.event.startDate).getFullYear() === currentYear);
  const streaks = computeStreaks(attendedItems.map((a) => new Date(a.event.startDate)));
  const streakWeeks = streaks.current;
  const badge = getBadgeInfo(attendedItems.length);

  const catCount: Record<string, number> = {};
  const venueCount: Record<string, number> = {};
  const vibeCount: Record<string, number> = {};
  const stamps: Record<string, number> = {};
  const monthlyCount = new Array(12).fill(0);
  for (const a of goingYear) {
    const cat = a.event?.category; if (cat) catCount[cat] = (catCount[cat] || 0) + 1;
    const venue = a.event?.placeName; if (venue) venueCount[venue] = (venueCount[venue] || 0) + 1;
    const dist = a.event?.district; if (dist) stamps[dist] = (stamps[dist] || 0) + 1;
    for (const v of a.event?.vibes ?? []) vibeCount[v] = (vibeCount[v] || 0) + 1;
    const date = a.event?.startDate ? new Date(a.event.startDate) : null;
    if (date) monthlyCount[date.getMonth()]++;
  }

  const districtVisits = REAL_DISTRICTS.map((d) => {
    const evs = attendedItems
      .filter((a) => a.event?.district === d.value)
      .map((a) => ({ date: new Date(a.event.startDate).toLocaleDateString("pl", { day: "numeric", month: "short" }), iso: a.event.startDate, title: a.event.title }))
      .sort((a, b) => a.iso.localeCompare(b.iso));
    return { district: d.value, label: d.label, count: evs.length, events: evs };
  });
  const districtsVisited = districtVisits.filter((v) => v.count > 0).length;

  const topCategory = Object.entries(catCount).sort((a, b) => b[1] - a[1])[0];
  const topVenue = Object.entries(venueCount).sort((a, b) => b[1] - a[1])[0];
  const topVibe = Object.entries(vibeCount).sort((a, b) => b[1] - a[1])[0];
  const maxMonth = Math.max(...monthlyCount, 1);

  const name = userData.name ?? "Użytkownik";
  const handle = userData.handle ?? name.toLowerCase().replace(/\s/g, "");
  const bio = userData.bio ?? "";
  const districtLabel = userData.district ? (districts.find((d) => d.value === userData.district)?.label ?? userData.district) : "";
  const avatarUrl = userData.image;
  const coverUrl = userData.coverImage;
  const joinYear = new Date(userData.createdAt).getFullYear();

  const coverGradient = COVER_GRADIENTS[name.length % COVER_GRADIENTS.length];

  const friendsLabel = friendCount === 1
    ? "1 osoba"
    : friendCount % 10 >= 2 && friendCount % 10 <= 4 && !(friendCount % 100 >= 12 && friendCount % 100 <= 14)
      ? `${friendCount} osoby`
      : `${friendCount} osób`;

  const remainingLabel = badge.remaining === 1
    ? "wydarzenie"
    : badge.remaining % 10 >= 2 && badge.remaining % 10 <= 4 && !(badge.remaining % 100 >= 12 && badge.remaining % 100 <= 14)
      ? "wydarzenia"
      : "wydarzeń";

  const challengeDefs = CHALLENGES.filter((c) => c.tier === challengeTab);
  const challengeProgress = new Map(
    initial.challenges.filter((c) => c.tier === challengeTab).map((c) => [c.challengeKey, c]),
  );
  const challengeDone = challengeDefs.filter((c) => challengeProgress.get(c.key)?.done).length;
  // FRIEND_REQUEST rows duplicate the friendship request list, so they are
  // rendered through pendingReqs only — counting both would double the badge.
  const shownNotifs = notifs.filter((n) => n.type !== "FRIEND_REQUEST");
  const unreadCount = pendingReqs.length + shownNotifs.length;
  const tierBadge = challengeDone >= challengeDefs.length ? "Diament"
    : challengeDone >= challengeDefs.length * 0.8 ? "Złoto"
    : challengeDone >= challengeDefs.length * 0.5 ? "Srebro"
    : challengeDone >= 1 ? "Brąz"
    : null;

  async function markAllRead() {
    await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-csrf-token": getCsrfToken() },
      body: JSON.stringify({ action: "markAllRead" }),
    });
    fetchNotifs();
    window.dispatchEvent(new Event("notif-refetch"));
  }

  async function acceptRequest(req: PendingReq) {
    await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-csrf-token": getCsrfToken() },
      body: JSON.stringify({ notificationId: req.id, action: "accept" }),
    });
    setToast("Znajomy dodany");
    fetchNotifs();
    setRefreshKey((k) => k + 1);
  }

  async function rejectRequest(req: PendingReq) {
    await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-csrf-token": getCsrfToken() },
      body: JSON.stringify({ notificationId: req.id, action: "reject" }),
    });
    fetchNotifs();
    setRefreshKey((k) => k + 1);
  }

  return (
    <div className="pz-scroll" style={{ position: "absolute", inset: 0, paddingBottom: "calc(96px + var(--safe-b))" }}>
      <div className="pz-page">
        <div style={{ padding: "0 18px" }}>

          {/* Masthead */}
          <header className="pz-masthead" style={{ marginTop: "calc(18px + var(--safe-t))" }}>
            <div className="pz-masthead-meta">
              <span className="pz-sans-display" style={{ fontSize: 17, color: "var(--ink)" }}>
                poznaj<span style={{ color: "var(--sage)" }}>.</span>
              </span>
              <div style={{ display: "flex", gap: 8 }}>
                <Link href="/settings" aria-label="Ustawienia" style={iconBtn}>
                  <SettingsIcon size={18} />
                </Link>
                <button onClick={() => setEditOpen(true)} aria-label="Edytuj profil" style={iconBtn}>
                  <EditIcon size={18} />
                </button>
              </div>
            </div>
            <span className="pz-eyebrow" style={{ display: "block", marginBottom: 10 }}>
              Profil · {MONTHS_NOM[now.getMonth()]} {currentYear}
            </span>
            <h1>
              Twój<br /><em>Poznań.</em>
            </h1>
            <div className="pz-masthead-foot">
              <span className="pz-eyebrow">@{handle}</span>
              <span className="pz-eyebrow">{attendedItems.length} wydarzeń · {districtsVisited}/{REAL_DISTRICTS.length} dzielnic</span>
            </div>
          </header>

          {/* Cover plate */}
          <div style={{
            position: "relative",
            height: "clamp(170px, 26vh, 300px)",
            marginTop: 18,
            borderRadius: 26,
            overflow: "hidden",
            background: coverUrl ? "var(--bg-soft)" : coverGradient,
          }}>
            {coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={coverUrl} alt="Zdjęcie w tle profilu" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            ) : (
              <>
                <span aria-hidden className="pz-title" style={{
                  position: "absolute", right: 16, bottom: -30,
                  fontSize: "clamp(110px, 24vw, 240px)", lineHeight: 0.8,
                  color: "rgba(255,255,255,0.22)", userSelect: "none",
                }}>
                  {name.trim().slice(0, 2)}
                </span>
                <span className="pz-eyebrow" style={{
                  position: "absolute", left: 18, bottom: 16,
                  color: "rgba(255,255,255,0.9)",
                }}>
                  {districtLabel || "Poznań"} · w POznaj od {joinYear}
                </span>
              </>
            )}
          </div>

          {/* Identity */}
          <section className="pz-profile-identity" style={{ marginTop: -44 }}>
            <div style={{
              width: 88, height: 88, borderRadius: 99, overflow: "hidden",
              border: "4px solid var(--bg)", boxShadow: "0 8px 24px rgba(0,0,0,0.18)",
              flexShrink: 0, background: avatarUrl ? "var(--bg-soft)" : coverGradient,
              position: "relative", zIndex: 1,
            }}>
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt="Zdjęcie profilowe" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
              ) : (
                <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontSize: 32, fontWeight: 800 }}>
                  {name[0]?.toUpperCase() ?? "?"}
                </div>
              )}
            </div>
            <div className="pz-profile-identity-main">
              <h2 className="pz-title" style={{ margin: 0, fontSize: "clamp(30px, 5vw, 44px)", lineHeight: 1 }}>{name}</h2>
              <div style={{ fontSize: "var(--text-sm)", color: "var(--ink-3)", marginTop: 5 }}>
                @{handle}{districtLabel ? ` · ${districtLabel}` : ""}
              </div>
              {bio && (
                <p style={{ margin: "10px 0 0", fontSize: "var(--text-sm)", lineHeight: 1.55, color: "var(--ink-2)", maxWidth: "58ch" }}>
                  {bio}
                </p>
              )}
            </div>
            <div className="pz-profile-identity-actions">
              <button className="pz-btn primary" onClick={() => setEditOpen(true)}>Edytuj profil</button>
              <button className="pz-btn ghost" onClick={() => setInviteOpen(true)}>Zaproś +</button>
            </div>
          </section>

          {/* Stats band */}
          <div className="pz-profile-stats" style={{ marginTop: 24 }}>
            {[
              { value: attendedItems.length, label: "wydarzeń" },
              { value: plannedItems.length, label: "w planach" },
              { value: `${districtsVisited}/${REAL_DISTRICTS.length}`, label: "dzielnic" },
              { value: streakWeeks, label: "tyg. serii" },
            ].map((s) => (
              <div key={s.label} className="pz-profile-stat">
                <div className="pz-profile-stat-value">{s.value}</div>
                <div className="pz-eyebrow pz-profile-stat-label">{s.label}</div>
              </div>
            ))}
          </div>

          {/* Notifications */}
          {unreadCount > 0 && (
            <section style={{ marginTop: 30 }}>
              <div className="pz-kicker-rule" style={{ marginBottom: 12 }}>Powiadomienia</div>
              <div className="pz-card" style={{ padding: "18px 20px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 8 }}>
                  <span className="pz-eyebrow" style={{ display: "inline-flex", alignItems: "center", gap: 7, color: "var(--ink)" }}>
                    <BellIcon size={14} /> Nowe · {unreadCount}
                  </span>
                  <button onClick={markAllRead} style={{ border: 0, background: "transparent", color: "var(--ink-4)", fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
                    Przeczytaj wszystkie
                  </button>
                </div>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  {pendingReqs.map((req) => (
                    <div key={req.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 0", borderBottom: "0.5px solid var(--line)" }}>
                      <div style={{ width: 38, height: 38, borderRadius: 99, background: COLORS[(req.senderId?.length ?? 0) % COLORS.length] ?? "#888", display: "inline-flex", alignItems: "center", justifyContent: "center", color: "white", fontSize: "var(--text-base)", fontWeight: 800, flexShrink: 0 }}>
                        {req.senderName?.[0]?.toUpperCase() ?? "?"}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: "var(--text-sm)", fontWeight: 600, color: "var(--ink)" }}>{req.senderName}</div>
                        <div style={{ fontSize: "var(--text-xs)", color: "var(--ink-3)" }}>chce być Twoim znajomym</div>
                      </div>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button onClick={() => acceptRequest(req)} style={{ border: 0, padding: "0 14px", minHeight: 40, borderRadius: 99, fontSize: "var(--text-xs)", fontWeight: 600, background: "var(--sage)", color: "white", cursor: "pointer" }}>Akceptuj</button>
                        <button onClick={() => rejectRequest(req)} style={{ border: 0, padding: "0 14px", minHeight: 40, borderRadius: 99, fontSize: "var(--text-xs)", fontWeight: 600, background: "var(--bg-soft)", color: "var(--ink-3)", cursor: "pointer" }}>Odrzuć</button>
                      </div>
                    </div>
                  ))}
                  {shownNotifs.map((n) => {
                    const content = (
                      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 0" }}>
                        <BellIcon size={18} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: "var(--text-sm)", fontWeight: 600, color: "var(--ink)" }}>{n.title}</div>
                          {n.body && <div style={{ fontSize: "var(--text-xs)", color: "var(--ink-3)" }}>{n.body}</div>}
                        </div>
                      </div>
                    );
                    return n.eventId ? (
                      <Link key={n.id} href={`/event/${n.eventId}`} style={{ textDecoration: "none", color: "inherit", borderBottom: "0.5px solid var(--line)", display: "block", paddingRight: 20, position: "relative" }}>
                        {content}
                        <span style={{ position: "absolute", right: 4, top: "50%", transform: "translateY(-50%)", color: "var(--ink-4)" }}>→</span>
                      </Link>
                    ) : (
                      <div key={n.id} style={{ borderBottom: "0.5px solid var(--line)", paddingRight: 20, position: "relative" }}>
                        {content}
                        <Link href="/profil" style={{ position: "absolute", right: 4, top: "50%", transform: "translateY(-50%)", color: "var(--ink-4)", textDecoration: "none" }}>→</Link>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* Passport hero */}
          <section style={{ marginTop: 34 }}>
            <div className="pz-kicker-rule" style={{ marginBottom: 12 }}>Paszport miejski</div>
            <div className="pz-profile-passport">
              <div>
                <h2 className="pz-title" style={{ margin: 0, fontSize: "clamp(28px, 4vw, 40px)", lineHeight: 1 }}>
                  Odkryj wszystkie<br /><em>dzielnice.</em>
                </h2>
                <p style={{ margin: "12px 0 0", fontSize: "var(--text-sm)", lineHeight: 1.55, color: "var(--ink-3)", maxWidth: "46ch" }}>
                  {districtsVisited === 0
                    ? "Zbieraj pieczątki za wydarzenia w każdej z sześciu dzielnic — otwórz paszport i zacznij kolekcję."
                    : `Masz ${districtsVisited} z ${REAL_DISTRICTS.length} pieczątek. Otwórz paszport i zobacz, które dzielnice zostały do odkrycia.`}
                </p>
                <div className="pz-profile-districts">
                  {districtVisits.map((d) => (
                    <div key={d.district} className="pz-profile-district" data-visited={d.count > 0 ? "true" : undefined}>
                      <span className="pz-profile-district-dot" />
                      <span>{d.label}</span>
                      <span className="pz-profile-district-count">{d.count}</span>
                    </div>
                  ))}
                </div>
                <button className="pz-btn primary" onClick={() => setPassportOpen(true)} style={{ height: 46, padding: "0 22px", fontSize: 14 }}>
                  <PassportIcon size={18} /> Otwórz paszport
                </button>
              </div>
              <div className="pz-profile-passport-card">
                <PassportCard visitedCount={districtsVisited} onClick={() => setPassportOpen(true)} />
              </div>
            </div>
          </section>

          {/* Rank + streak */}
          <section style={{ marginTop: 36 }}>
            <div className="pz-kicker-rule" style={{ marginBottom: 12 }}>Twój rytm</div>
            <div className="pz-profile-grid">
              <div className="pz-card" style={{ padding: 20 }}>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16 }}>
                  <div>
                    <div className="pz-eyebrow">Ranga</div>
                    <div className="pz-title" style={{ marginTop: 4, fontSize: "clamp(26px, 4vw, 36px)", lineHeight: 1 }}>{badge.title}</div>
                    {badge.next && (
                      <div style={{ marginTop: 7, fontSize: 12, color: "var(--ink-3)" }}>
                        Do rangi „{badge.next}” jeszcze {badge.remaining} {remainingLabel}.
                      </div>
                    )}
                  </div>
                  <div style={{ textAlign: "right", flexShrink: 0 }}>
                    <div className="pz-num" style={{ fontSize: 32, fontWeight: 600, lineHeight: 1 }}>{attendedItems.length}</div>
                    <div className="pz-eyebrow" style={{ marginTop: 4 }}>w {currentYear}</div>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "flex-end", gap: 5, height: 88, marginTop: 20 }}>
                  {monthlyCount.map((val, i) => {
                    const h = val === 0 ? 0 : Math.max(8, (val / maxMonth) * 60);
                    const current = i === now.getMonth();
                    return (
                      <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }} title={`${MONTHS_SHORT[i]}: ${val}`}>
                        <div style={{ width: "100%", height: 62, display: "flex", alignItems: "flex-end", borderRadius: 4, background: "var(--bg-soft)", overflow: "hidden" }}>
                          <div style={{ width: "100%", height: h, background: current ? "var(--sage)" : "var(--ink-3)", opacity: current ? 1 : 0.45 }} />
                        </div>
                        <span style={{ fontSize: 9.5, fontWeight: 600, color: current ? "var(--ink)" : "var(--ink-4)" }}>{MONTHS_SHORT[i]}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <StreakCard weeks={streakWeeks} longest={streaks.longest} />
            </div>
          </section>

          {/* Wrapped + tune-up */}
          <section style={{ marginTop: 24 }}>
            <div className="pz-profile-split">
              <button onClick={() => setYirOpen(true)} className="pz-card" style={{
                position: "relative", overflow: "hidden", textAlign: "left", border: 0, cursor: "pointer",
                padding: 22, minHeight: 190, color: "white",
                background: "linear-gradient(135deg,#6E3DFF 0%,#FF3D7F 60%,#FF6B2C 100%)",
                boxShadow: "0 14px 34px -18px rgba(110,61,255,0.7)",
                display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 18,
              }}>
                <div>
                  <div className="pz-eyebrow" style={{ color: "rgba(255,255,255,0.75)" }}>POznaj wrapped</div>
                  <div className="pz-title" style={{ fontSize: "clamp(30px, 5vw, 40px)", lineHeight: 1, marginTop: 6 }}>Twój {currentYear}.</div>
                  <div style={{ fontSize: 13, opacity: 0.9, marginTop: 8 }}>
                    {goingYear.length} wydarzeń · {districtsVisited} dzielnic · {streakWeeks} tyg. serii
                  </div>
                </div>
                <span className="pz-eyebrow" style={{ color: "white", display: "inline-flex", alignItems: "center", gap: 6 }}>
                  Zobacz podsumowanie <ArrowIcon size={14} />
                </span>
                <span aria-hidden className="pz-title" style={{
                  position: "absolute", right: 10, bottom: -26, fontSize: 120, lineHeight: 0.8,
                  opacity: 0.14, color: "white",
                }}>
                  {currentYear}
                </span>
              </button>

              <button onClick={() => setShowQuiz(true)} className="pz-card" style={{
                position: "relative", textAlign: "left", border: 0, cursor: "pointer",
                padding: 22, minHeight: 190,
                background: "linear-gradient(135deg, color-mix(in oklab, var(--sage) 16%, var(--bg-elev)) 0%, var(--bg-elev) 72%)",
                display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 18,
              }}>
                <div style={{
                  width: 44, height: 44, borderRadius: 14, background: "var(--sage)", color: "var(--bg)",
                  display: "inline-flex", alignItems: "center", justifyContent: "center",
                  fontFamily: "var(--font-display)", fontSize: 24,
                }}>?</div>
                <div>
                  <div className="pz-title" style={{ fontSize: "clamp(24px, 4vw, 30px)", lineHeight: 1 }}>Tune-up nastroju.</div>
                  <div style={{ fontSize: 12.5, color: "var(--ink-3)", marginTop: 7 }}>4 pytania · odpalimy świeży feed</div>
                </div>
                <span className="pz-eyebrow" style={{ color: "var(--ink)", display: "inline-flex", alignItems: "center", gap: 6 }}>
                  Zacznij <ArrowIcon size={14} />
                </span>
              </button>
            </div>
          </section>

          {/* Challenges */}
          <section style={{ marginTop: 36 }}>
            <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 16, flexWrap: "wrap", marginBottom: 14 }}>
              <div>
                <div className="pz-kicker-rule" style={{ marginBottom: 8 }}>Wyzwania</div>
                <h2 className="pz-title pz-section-head" style={{ margin: 0, fontSize: 26 }}>Zbieraj odznaki.</h2>
              </div>
              <div className="pz-seg">
                {(["daily", "weekly", "monthly"] as const).map((t) => {
                  const td = CHALLENGES.filter((c) => c.tier === t);
                  const fd = initial.challenges.filter((c) => c.tier === t && c.done);
                  return (
                    <button key={t} onClick={() => setChallengeTab(t)} data-active={challengeTab === t ? "true" : undefined}>
                      {t === "daily" ? "Dziś" : t === "weekly" ? "Tydzień" : "Miesiąc"}
                      {fd.length > 0 ? ` ${fd.length}/${td.length}` : ""}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pz-card" style={{ padding: "18px 20px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 16 }}>
                <span className="pz-eyebrow">
                  {challengeTab === "daily" ? "Dzienne" : challengeTab === "weekly" ? "Tygodniowe" : "Miesięczne"} · {challengeDone}/{challengeDefs.length}
                </span>
                {tierBadge && <span className="pz-pill outline" style={{ fontSize: 10 }}>{tierBadge}</span>}
              </div>
              <div className="pz-profile-challenges">
                {challengeDefs.map((def) => {
                  const p = challengeProgress.get(def.key);
                  const progress = p?.progress ?? 0;
                  const done = p?.done ?? false;
                  return (
                    <div key={def.key} style={{ display: "flex", gap: 12 }}>
                      <span style={{
                        width: 36, height: 36, borderRadius: 12, background: "var(--bg-soft)",
                        display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                        color: done ? "var(--sage)" : "var(--ink-3)",
                      }}>
                        {CHALLENGE_ICONS[def.icon] ?? <SparkIcon size={16} />}
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10 }}>
                          <span style={{ fontSize: 13.5, fontWeight: 600, color: "var(--ink)" }}>{def.title}</span>
                          <span className="pz-num" style={{ fontSize: 11, color: done ? "var(--sage)" : "var(--ink-4)", display: "inline-flex", alignItems: "center" }}>
                            {done ? <CheckIcon size={13} /> : `${progress}/${def.maxProgress}`}
                          </span>
                        </div>
                        <div style={{ height: 4, borderRadius: 99, background: "var(--line-2)", overflow: "hidden", marginTop: 6 }}>
                          <div style={{ width: `${Math.min(100, (progress / def.maxProgress) * 100)}%`, height: "100%", borderRadius: 99, background: done ? "var(--sage)" : "var(--ink-3)", transition: "width var(--dur-slow) var(--ease-out-quart)" }} />
                        </div>
                        <div style={{ fontSize: 11, color: "var(--ink-4)", marginTop: 5 }}>{def.desc}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Friends */}
          <section style={{ marginTop: 36 }}>
            <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 16, marginBottom: 14 }}>
              <div>
                <div className="pz-kicker-rule" style={{ marginBottom: 8 }}>Znajomi · {friendsLabel}</div>
                <h2 className="pz-title pz-section-head" style={{ margin: 0, fontSize: 26 }}>Twoja ekipa.</h2>
              </div>
              <button className="pz-btn ghost" onClick={() => setInviteOpen(true)} style={{ height: 40, padding: "0 18px", fontSize: 13 }}>
                Zaproś +
              </button>
            </div>
            {friendsList.length > 0 ? (
              <div style={{ display: "flex", gap: 16, overflowX: "auto", paddingBottom: 4 }}>
                {friendsList.map((f) => (
                  <Link key={f.id} href={`/user/${f.id}`} style={{ textAlign: "center", flex: "0 0 62px", textDecoration: "none" }}>
                    <div style={{
                      width: 58, height: 58, borderRadius: 99, background: f.color,
                      color: f.color === "#C8FF2E" ? "#0F1A0A" : "white",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: "var(--text-lg)", fontWeight: 800,
                      border: "2px solid var(--bg)", boxShadow: "0 4px 12px rgba(0,0,0,0.10)",
                    }}>{f.name[0]}</div>
                    <div style={{ fontSize: "var(--text-xs)", fontWeight: 600, marginTop: 6, color: "var(--ink-2)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{f.name}</div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="pz-card" style={{ padding: 24, textAlign: "center" }}>
                <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-3)", margin: "0 auto 14px", maxWidth: 320 }}>
                  Zaproś znajomych i zobacz, gdzie się wybierają.
                </p>
                <button className="pz-btn primary" onClick={() => setInviteOpen(true)}>Zaproś znajomych</button>
              </div>
            )}
          </section>

          {/* Friend activity */}
          <section style={{ marginTop: 36 }}>
            <div className="pz-kicker-rule" style={{ marginBottom: 12 }}>Co u znajomych</div>
            {activities.length > 0 ? (
              <div className="pz-card" style={{ padding: "0 20px" }}>
                {activities.map((a, i) => (
                  <Link key={a.id} href={`/event/${a.event.id}`} style={{
                    display: "flex", alignItems: "center", gap: 14, padding: "14px 0",
                    borderBottom: i === activities.length - 1 ? "none" : "0.5px solid var(--line)",
                    textDecoration: "none", color: "inherit",
                  }}>
                    <div style={{
                      width: 40, height: 40, borderRadius: 99,
                      background: `hsl(${((a.user?.name ?? "").length * 37) % 360},70%,55%)`,
                      color: "white", display: "inline-flex", alignItems: "center", justifyContent: "center",
                      fontSize: 14, fontWeight: 800, flexShrink: 0,
                    }}>
                      {a.user?.name?.[0]?.toUpperCase() ?? "?"}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: "var(--text-sm)", color: "var(--ink-2)", lineHeight: 1.4 }}>
                        <b style={{ color: "var(--ink)" }}>{a.user?.name ?? "Znajomy"}</b>
                        {a.type === "GOING" ? " idzie na " : " zapisał "}
                        <b style={{ color: "var(--ink)" }}>{a.event?.title ?? "wydarzenie"}</b>
                      </div>
                      <div className="pz-eyebrow" style={{ marginTop: 4 }}>
                        {a.event?.category ?? "Kultura"} · {timeAgo(new Date(a.createdAt), nowMs)}
                      </div>
                    </div>
                    <ArrowIcon size={14} />
                  </Link>
                ))}
              </div>
            ) : (
              <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-4)", padding: "8px 0" }}>
                Kiedy znajomi dodadzą wydarzenia, zobaczysz je tutaj.
              </p>
            )}
          </section>

          {/* Sign out */}
          <footer style={{ marginTop: 40, paddingTop: 24, borderTop: "1px solid var(--line-2)" }}>
            <button onClick={() => signOut()} className="pz-btn ghost" style={{ width: "100%", height: 50 }}>Wyloguj się</button>
            <div style={{ display: "flex", justifyContent: "center", gap: 16, marginTop: 14, fontSize: 12 }}>
              <Link href="/privacy" style={{ color: "var(--ink-4)", textDecoration: "none" }}>Prywatność</Link>
              <Link href="/terms" style={{ color: "var(--ink-4)", textDecoration: "none" }}>Regulamin</Link>
            </div>
            <div className="pz-eyebrow" style={{ textAlign: "center", marginTop: 14 }}>
              poznaj. · Poznań {currentYear}
            </div>
          </footer>
        </div>
      </div>

      {showQuiz && <VibeQuiz onClose={() => setShowQuiz(false)} />}
      <YearInReview open={yirOpen} onClose={() => setYirOpen(false)}
        stats={{
          events: goingYear.length,
          saved: savedYear.length,
          friends: friendCount,
          topDistrict: Object.entries(stamps).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "Poznań",
          topCategory: topCategory?.[0] ?? "Kulturalne",
          topVenue: topVenue?.[0] ?? "",
          topVibe: topVibe?.[0] ?? "Kulturalne",
          streak: streakWeeks,
          monthlyCount,
          maxMonth,
          catCount,
          vibeCount,
        }} />
      <PassportBooklet key={passportOpen ? "open" : "closed"} open={passportOpen} onClose={() => setPassportOpen(false)} visits={districtVisits} userName={name} />
      {inviteOpen && <InviteModal onClose={() => setInviteOpen(false)} />}
      {editOpen && (
        <EditProfile
          user={{ name, handle, bio, district: userData.district, image: userData.image, coverImage: userData.coverImage }}
          onClose={() => setEditOpen(false)}
          onSaved={() => setRefreshKey((k) => k + 1)}
        />
      )}
      <Toast msg={toast} onClear={() => setToast(null)} />
    </div>
  );
}
