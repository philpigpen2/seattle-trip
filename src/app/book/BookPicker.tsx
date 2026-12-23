"use client";

import { useEffect, useState } from "react";
import type { Minutes } from "@/lib/book-config";
import styles from "./book.module.css";

type Mode = "whatsapp" | "phone" | "zoom";

const MODES: { id: Mode; label: string; formAnswer: string; blurb: string; icon: string }[] = [
  { id: "whatsapp", label: "WhatsApp", formAnswer: "WhatsApp", blurb: "Voice or video, from anywhere.", icon: "💬" },
  { id: "phone", label: "Phone call", formAnswer: "Phone", blurb: "Old school. I ring you.", icon: "📞" },
  { id: "zoom", label: "Zoom", formAnswer: "Zoom", blurb: "Faces, screens, the works.", icon: "🎥" },
];

const LENGTHS: { minutes: Minutes; blurb: string }[] = [
  { minutes: 15, blurb: "A quick one" },
  { minutes: 30, blurb: "A proper chat" },
  { minutes: 60, blurb: "Put the kettle on" },
];

type Props = {
  links: Record<Minutes, string>;
  whatsapp: string;
  phone: string;
  zoomUrl: string;
};

export function BookPicker({ links, whatsapp, phone, zoomUrl }: Props) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [minutes, setMinutes] = useState<Minutes | null>(null);
  const [localHours, setLocalHours] = useState<string | null>(null);

  // Optional preset from the link, e.g. /book?mode=zoom&length=60.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const m = q.get("mode");
    if (m === "whatsapp" || m === "phone" || m === "zoom") setMode(m);
    const l = Number(q.get("length"));
    if ((l === 15 || l === 30 || l === 60) && links[l]) setMinutes(l);
    setLocalHours(visitorHours());
  }, [links]);

  const chosen = MODES.find((m) => m.id === mode);
  const link = minutes ? links[minutes] : "";

  return (
    <>
      <section className={styles.where}>
        <span className={styles.pin} aria-hidden>📍</span>
        <p>
          I&rsquo;m based in <strong>Atlanta</strong>, so my day runs on Eastern time:{" "}
          <strong>10am to 5pm, Monday to Friday</strong>.{" "}
          {localHours ? <span className={styles.local}>{localHours}</span> : null}
        </p>
      </section>

      <section className={styles.step}>
        <h2 className={styles.stepTitle}>
          <span className={styles.num}>1</span> How shall we talk?
        </h2>
        <div className={styles.modes} role="radiogroup" aria-label="How shall we talk?">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={mode === m.id}
              className={`${styles.card} ${mode === m.id ? styles.selected : ""}`}
              onClick={() => setMode(m.id)}
            >
              <span className={styles.icon} aria-hidden>{m.icon}</span>
              <span className={styles.cardLabel}>{m.label}</span>
              <span className={styles.cardBlurb}>{m.blurb}</span>
            </button>
          ))}
        </div>
      </section>

      <section className={styles.step}>
        <h2 className={styles.stepTitle}>
          <span className={styles.num}>2</span> How long?
        </h2>
        <div className={styles.lengths} role="radiogroup" aria-label="How long?">
          {LENGTHS.map((l) => {
            const open = Boolean(links[l.minutes]);
            return (
              <button
                key={l.minutes}
                type="button"
                role="radio"
                aria-checked={minutes === l.minutes}
                disabled={!open}
                className={`${styles.chip} ${minutes === l.minutes ? styles.selected : ""}`}
                onClick={() => setMinutes(l.minutes)}
              >
                <span className={styles.chipMin}>{l.minutes} min</span>
                <span className={styles.cardBlurb}>{open ? l.blurb : "Opening soon"}</span>
              </button>
            );
          })}
        </div>
      </section>

      {chosen && minutes && link ? (
        <section className={styles.step}>
          <h2 className={styles.stepTitle}>
            <span className={styles.num}>3</span> Pick a time
          </h2>
          <div className={styles.summary}>
            <p>
              <strong>
                {chosen.label}, {minutes} minutes.
              </strong>{" "}
              {howItWorks(chosen.id, { whatsapp, phone, zoomUrl })}
            </p>
            <p className={styles.tip}>
              When the form asks how you&rsquo;d like to talk, say <strong>{chosen.formAnswer}</strong>.
            </p>
          </div>
          <iframe
            key={link}
            src={`${link}${link.includes("?") ? "&" : "?"}gv=true`}
            title={`Pick a time for a ${minutes}-minute call with Phil`}
            className={styles.calendar}
          />
          <p className={styles.fallback}>
            Calendar not loading?{" "}
            <a href={link} target="_blank" rel="noopener noreferrer">
              Open it in a new tab
            </a>
            .
          </p>
        </section>
      ) : (
        <p className={styles.waiting}>Pick both and the calendar appears here.</p>
      )}

      <footer className={styles.footer}>
        Times on the calendar show in your own time zone. I promise to be on time; my Wi-Fi makes no such promise.
      </footer>
    </>
  );
}

function howItWorks(mode: Mode, c: { whatsapp: string; phone: string; zoomUrl: string }) {
  if (mode === "whatsapp") {
    return c.whatsapp
      ? `I'll message you on WhatsApp at the time. You can reach me there on ${c.whatsapp}.`
      : "I'll call you on WhatsApp at the time, on the number you give.";
  }
  if (mode === "phone") {
    return c.phone
      ? `I'll call you on the number you give. If you'd rather ring me, I'm on ${c.phone}.`
      : "I'll call you on the number you give.";
  }
  return c.zoomUrl
    ? `Here's my Zoom link: ${c.zoomUrl} (it's in your invite too).`
    : "I'll send you a Zoom link before we talk.";
}

/** "That's 3pm to 10pm for you (London)." or null when the visitor is on Eastern time too. */
function visitorHours(): string | null {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const now = new Date();
    const offset = (zone: string) =>
      new Date(now.toLocaleString("en-US", { timeZone: zone })).getTime() -
      new Date(now.toLocaleString("en-US", { timeZone: "UTC" })).getTime();
    const etOffset = offset("America/New_York");
    if (offset(tz) === etOffset) return "Same as you, by the look of it.";
    const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(now);
    const [y, m, d] = ymd.split("-").map(Number);
    const at = (h: number) => new Date(Date.UTC(y, m - 1, d, h) - etOffset);
    const fmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz });
    const short = (date: Date) => fmt.format(date).replace(":00", "").replace(" ", "").toLowerCase();
    const city = tz.split("/").pop()?.replace(/_/g, " ") ?? tz;
    return `That's ${short(at(10))} to ${short(at(17))} for you (${city}).`;
  } catch {
    return null;
  }
}
