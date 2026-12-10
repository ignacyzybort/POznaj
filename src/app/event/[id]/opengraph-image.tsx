import { ImageResponse } from "next/og";
import { prisma } from "@/lib/prisma";
import { displayTitle } from "@/lib/feed";

export const alt = "Wydarzenie w Poznaniu — POznaj";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
// Social crawlers hit the same event card repeatedly; cache the rendered PNG.
export const revalidate = 86400;

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("pl-PL", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Warsaw",
  }).format(date);
}

export default async function EventOpengraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const event = await prisma.event.findUnique({
    where: { id },
    select: {
      title: true,
      placeName: true,
      district: true,
      category: true,
      startDate: true,
    },
  });

  const title = displayTitle(event?.title ?? "Wydarzenie w Poznaniu").slice(0, 96);
  const place = event?.placeName ?? "Poznań";
  const meta = event
    ? `${event.category} · ${formatDate(event.startDate)}${event.district && event.district !== "Inny" ? ` · ${event.district}` : ""}`
    : "po-znaj.pl";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#1A1B20",
          color: "#F4F4F6",
          padding: "64px 72px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "baseline", fontSize: 32, fontWeight: 700, letterSpacing: "-0.04em" }}>
            poznaj<span style={{ color: "#8FB28E" }}>.</span>
          </div>
          <div style={{ display: "flex", fontSize: 18, letterSpacing: "0.16em", textTransform: "uppercase", color: "#8FB28E" }}>
            {event?.category ?? "Wydarzenie"}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div
            style={{
              display: "flex",
              fontSize: title.length > 64 ? 54 : 68,
              lineHeight: 1.06,
              letterSpacing: "-0.035em",
              fontFamily: "serif",
              maxWidth: 1040,
            }}
          >
            {title}
          </div>
          <div style={{ display: "flex", fontSize: 24, color: "rgba(244,244,246,0.66)" }}>{place}</div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid rgba(244,244,246,0.18)",
            paddingTop: 24,
            fontSize: 20,
            color: "rgba(244,244,246,0.62)",
          }}
        >
          <div style={{ display: "flex" }}>{meta}</div>
          <div style={{ display: "flex" }}>po-znaj.pl</div>
        </div>
      </div>
    ),
    size,
  );
}
