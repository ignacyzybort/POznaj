"use client";

import Image from "next/image";
import { useState } from "react";
import { EventData, categoryColors } from "@/lib/data";

const CAT_GLYPH: Record<string, string> = {
  Muzyka: "♪", Kino: "✦", Sztuka: "◆", Sport: "↗", Teatr: "☾",
  Warsztaty: "✺", Konferencje: "◯", Jedzenie: "✿", Inne: "✶",
};

type Style = "collage" | "gradient" | "typographic";

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}
function rnd(seed: number, i: number): number {
  // Quantized: Math.sin can differ in the last ULPs between Node and browser
  // engines, which broke React hydration on generated SVG attributes.
  return Math.round(((Math.sin(seed * 9301 + i * 49297) + 1) / 2) * 1000) / 1000;
}

const CATEGORY_LABEL: Record<string, string> = {
  Kino: "Kino", Muzyka: "Muzyka", Sztuka: "Sztuka", Sport: "Sport",
  Teatr: "Teatr", Warsztaty: "Warsztaty", Konferencje: "Konferencje",
  Jedzenie: "Jedzenie", Inne: "Inne",
};

// TMDB serves the same poster at several widths. The scraped URL is w300,
// which is soft on retina cards and very soft in the 340px-tall detail hero,
// so offer the larger renditions to the browser instead of shipping one size.
const TMDB_PREFIX = "https://image.tmdb.org/t/p/";
function tmdbSrcSet(url: string): string | undefined {
  if (!url.startsWith(TMDB_PREFIX)) return undefined;
  const rest = url.slice(TMDB_PREFIX.length);
  const slash = rest.indexOf("/");
  if (slash < 0) return undefined;
  const path = rest.slice(slash + 1);
  return [300, 500, 780]
    .map((w) => `${TMDB_PREFIX}w${w}/${path} ${w}w`)
    .join(", ");
}

// Scraped WordPress posters (MNP especially) are often multi-megabyte PNGs.
// Next's optimizer turns those into sized AVIF/WebP. TMDB keeps the explicit
// srcset because its URLs encode the source width.
const OPTIMIZED_HOSTS = ["https://pik.poznan.pl/", "https://mnp.art.pl/"];

export default function EventArt({
  event, height = 180, style = "collage", forceArt = false, className = "",
  sizes = "(max-width: 420px) 100vw, 420px", priority = false,
}: {
  event: Pick<EventData, "id" | "category" | "title" | "time" | "imageUrl">;
  height?: number;
  style?: Style;
  forceArt?: boolean;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  if (!forceArt && event.imageUrl && !imgFailed) {
    return (
      <div className={`pz-art ${className}`} style={{ height, background: "var(--bg-soft)" }}>
        {OPTIMIZED_HOSTS.some((host) => event.imageUrl!.startsWith(host)) ? (
          <Image
            src={event.imageUrl}
            alt={`Zdjęcie wydarzenia: ${event.title}`}
            fill
            sizes={sizes}
            preload={priority}
            className={`pz-img-reveal${imgLoaded ? " loaded" : ""}`}
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgFailed(true)}
            style={{ objectFit: "cover" }}
          />
        ) : (
          <img
            src={event.imageUrl}
            srcSet={tmdbSrcSet(event.imageUrl)}
            alt={`Zdjęcie wydarzenia: ${event.title}`}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            decoding="async"
            sizes={sizes}
            width={420}
            height={Math.round(420 * (height / (height > 200 ? 16 : 9)))}
            className={`pz-img-reveal${imgLoaded ? " loaded" : ""}`}
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgFailed(true)}
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
          />
        )}
      </div>
    );
  }

  const tone = categoryColors[event.category] ?? categoryColors.Inne;
  const seed = hashStr(event.id);
  const glyph = CAT_GLYPH[event.category] ?? "✶";
  const label = CATEGORY_LABEL[event.category] ?? event.category;
  const gradientBg = `radial-gradient(circle at ${20 + rnd(seed, 1) * 60}% ${20 + rnd(seed, 2) * 60}%, ${tone.bg}, ${tone.bg} 40%, color-mix(in oklab, ${tone.bg} 60%, black))`;
  const gradientOverlay = `radial-gradient(circle at ${rnd(seed, 3) * 100}% ${rnd(seed, 4) * 100}%, white, transparent 40%)`;


  if (style === "typographic") {
    const words = event.title.split(" ").slice(0, 4).join(" ");
    const size = height < 150 ? 26 : height < 200 ? 34 : 46;
    return (
      <div className="pz-art pz-art-noise" style={{
        height, background: tone.bg, color: tone.fg,
        padding: "14px 16px", display: "flex", alignItems: "flex-end", overflow: "hidden",
      }}>
        <div style={{ position: "relative", zIndex: 2, lineHeight: 0.92, overflow: "hidden", maxHeight: "100%" }}>
          <div className="pz-display" style={{ fontSize: size, letterSpacing: "-0.04em", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
            {words}
          </div>
          <div className="pz-mono" style={{ fontSize: 9.5, marginTop: 8, opacity: 0.7, letterSpacing: "0.08em" }}>
            {label.toUpperCase()}{event.time ? ` · ${event.time}` : ""}
          </div>
        </div>
      </div>
    );
  }

  if (style === "gradient") {
    return (
      <div className={`pz-art ${className}`} style={{
        height,
        background: gradientBg,
        color: tone.fg,
        position: "relative",
      }}>
        <div style={{
          position: "absolute", inset: 0, opacity: 0.18,
          background: gradientOverlay,
        }} />
        <div style={{
          position: "absolute", right: 14, top: 12, fontSize: 50, opacity: 0.5,
          fontFamily: "var(--font-display)", lineHeight: 1,
        }}>{glyph}</div>
      </div>
    );
  }

  // collage (default)
  const shapes = Array.from({ length: 4 }, (_, i) => ({
    x: rnd(seed, i * 7 + 1) * 100,
    y: rnd(seed, i * 7 + 2) * 100,
    r: 20 + rnd(seed, i * 7 + 3) * 30,
    shape: (["circle", "square", "tri", "half"] as const)[i % 4],
    rot: rnd(seed, i * 7 + 4) * 90,
  }));

  return (
    <div className={`pz-art pz-art-noise ${className}`} style={{
      height, background: tone.bg, color: tone.fg, position: "relative",
    }}>
      <svg
        width="100%" height="100%"
        viewBox="0 0 100 100" preserveAspectRatio="none"
        style={{ position: "absolute", inset: 0 }}
      >
        <defs>
          <pattern id={`dots-${event.id}`} width="3" height="3" patternUnits="userSpaceOnUse">
            <circle cx="1.5" cy="1.5" r="0.45" fill="currentColor" opacity="0.55" />
          </pattern>
        </defs>
        {shapes.map((s, i) => {
          const fill = i === 0
            ? `url(#dots-${event.id})`
            : i === 1
              ? "rgba(255,255,255,0.22)"
              : "rgba(0,0,0,0.10)";
          if (s.shape === "circle") {
            return <circle key={i} cx={s.x} cy={s.y} r={s.r / 2.4} fill={fill} />;
          }
          if (s.shape === "square") {
            return (
              <rect key={i}
                    x={s.x - s.r / 3} y={s.y - s.r / 3}
                    width={s.r / 1.5} height={s.r / 1.5}
                    fill={fill} rx="2"
                    transform={`rotate(${s.rot} ${s.x} ${s.y})`} />
            );
          }
          if (s.shape === "tri") {
            const pts = `${s.x},${s.y - s.r / 3} ${s.x + s.r / 3},${s.y + s.r / 3} ${s.x - s.r / 3},${s.y + s.r / 3}`;
            return (
              <polygon key={i} points={pts} fill={fill}
                       transform={`rotate(${s.rot} ${s.x} ${s.y})`} />
            );
          }
          return (
            <path key={i}
                  d={`M ${s.x - s.r / 3} ${s.y} A ${s.r / 3} ${s.r / 3} 0 0 1 ${s.x + s.r / 3} ${s.y} Z`}
                  fill={fill}
                  transform={`rotate(${s.rot} ${s.x} ${s.y})`} />
          );
        })}
      </svg>
      <div style={{
        position: "absolute", left: "50%", top: "50%",
        transform: "translate(-50%, -50%) rotate(-6deg)",
        fontSize: Math.max(64, height * 0.55), lineHeight: 1, fontFamily: "var(--font-display)",
        opacity: 0.92, mixBlendMode: "multiply",
      }}>{glyph}</div>
    </div>
  );
}
