"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { Minutes } from "@/lib/book-config";
import styles from "./book.module.css";

type Mode = "whatsapp" | "phone" | "zoom";

const MODES: { id: Mode; label: string; formAnswer: string; blurb: string }[] = [
  { id: "whatsapp", label: "WhatsApp", formAnswer: "WhatsApp", blurb: "Voice or video, wherever you are" },
  { id: "phone", label: "Phone", formAnswer: "Phone", blurb: "Old school. I ring you" },
  { id: "zoom", label: "Zoom", formAnswer: "Zoom", blurb: "Faces, screens, the works" },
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
  const [minutes, setMinutes] = useState<Minutes>(links[30] ? 30 : 15);
  const [localHours, setLocalHours] = useState<string | null>(null);

  // Optional preset from the link, e.g. /book?mode=zoom&length=60. The URL and the visitor's
  // time zone exist only in the browser, so they are read after mount (no hydration mismatch).
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const m = q.get("mode");
    if (m === "whatsapp" || m === "phone" || m === "zoom") setMode(m);
    const l = Number(q.get("length"));
    if ((l === 15 || l === 30 || l === 60) && links[l]) setMinutes(l);
    setLocalHours(visitorHours());
  }, [links]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const chosen = MODES.find((m) => m.id === mode);
  const link = links[minutes];

  return (
    <>
      <p className={styles.where}>
        I&rsquo;m in <strong>Atlanta</strong>, so my day runs on Eastern time:{" "}
        <strong>10am to 5pm, Monday to Friday</strong>.
        {localHours ? <span className={styles.local}> {localHours}</span> : null}
      </p>

      <section className={styles.step}>
        <h2 className={styles.stepTitle}>How shall we talk?</h2>
        <div className={styles.modes} role="radiogroup" aria-label="How shall we talk?">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={mode === m.id}
              className={`${styles.option} ${mode === m.id ? styles.selected : ""}`}
              onClick={() => setMode(m.id)}
            >
              <span className={styles.dot} aria-hidden />
              <span className={styles.optionLabel}>{m.label}</span>
              <span className={styles.optionBlurb}>{m.blurb}</span>
            </button>
          ))}
        </div>
      </section>

      <section className={styles.step}>
        <h2 className={styles.stepTitle}>How long?</h2>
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
                className={`${styles.length} ${minutes === l.minutes ? styles.selected : ""}`}
                onClick={() => setMinutes(l.minutes)}
              >
                <span className={styles.optionLabel}>{l.minutes} min</span>
                <span className={styles.optionBlurb}>{open ? l.blurb : "Opening soon"}</span>
              </button>
            );
          })}
        </div>
      </section>

      {chosen && link ? (
        <section className={styles.step}>
          <h2 className={styles.stepTitle}>Pick a time</h2>
          <p className={styles.summary}>
            <strong>
              {chosen.label}, {minutes} minutes.
            </strong>{" "}
            {howItWorks(chosen.id, { whatsapp, phone, zoomUrl })}{" "}
            When the form asks how you&rsquo;d like to talk, answer <strong>{chosen.formAnswer}</strong>.
          </p>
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
        <p className={styles.waiting}>Choose how we talk and the calendar appears here.</p>
      )}

      <footer className={styles.footer}>I promise to be on time. My Wi-Fi makes no such promise.</footer>
    </>
  );
}

const digits = (s: string) => s.replace(/\D/g, "");

function howItWorks(mode: Mode, c: { whatsapp: string; phone: string; zoomUrl: string }): ReactNode {
  if (mode === "whatsapp") {
    return c.whatsapp ? (
      <>
        I&rsquo;ll call you on WhatsApp at the time. Running late? Message me on{" "}
        <a href={`https://wa.me/${digits(c.whatsapp)}`} target="_blank" rel="noopener noreferrer">
          {c.whatsapp}
        </a>
        .
      </>
    ) : (
      "I'll call you on WhatsApp at the time, on the number you give."
    );
  }
  if (mode === "phone") {
    return c.phone ? (
      <>
        I&rsquo;ll call you on the number you give. If you&rsquo;d rather ring me, I&rsquo;m on{" "}
        <a href={`tel:+${digits(c.phone)}`}>{c.phone}</a>.
      </>
    ) : (
      "I'll call you on the number you give."
    );
  }
  return c.zoomUrl ? (
    <>
      At the time, join me in{" "}
      <a href={c.zoomUrl} target="_blank" rel="noopener noreferrer">
        my Zoom room
      </a>
      .
    </>
  ) : (
    "I'll send you a Zoom link before we talk."
  );
}

/** "That's 3pm to 10pm for you (London)." or a short note when the visitor is on Eastern time too. */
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
    const short = (date: Date) => fmt.format(date).replace(":00", "").replace(/\s/g, "").toLowerCase();
    const city = tz.split("/").pop()?.replace(/_/g, " ") ?? tz;
    return `That's ${short(at(10))} to ${short(at(17))} for you (${city}).`;
  } catch {
    return null;
  }
}
