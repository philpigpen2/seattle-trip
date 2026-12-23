"use client";

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import type { Minutes } from "@/lib/book-config";
import styles from "./book.module.css";

type Mode = "whatsapp" | "phone" | "zoom";

const MODES: { id: Mode; label: string; blurb: string }[] = [
  { id: "whatsapp", label: "WhatsApp", blurb: "Voice or video, wherever you are" },
  { id: "phone", label: "Phone", blurb: "Old school. I ring you" },
  { id: "zoom", label: "Zoom", blurb: "Faces, screens, the works" },
];

const LENGTHS: { minutes: Minutes; blurb: string }[] = [
  { minutes: 15, blurb: "A quick one" },
  { minutes: 30, blurb: "A proper chat" },
  { minutes: 60, blurb: "Put the kettle on" },
];

type Props = { whatsapp: string; phone: string; zoomUrl: string };
type Slots = { state: "loading" } | { state: "ready"; slots: string[] } | { state: "closed" };
type Sent = { state: "idle" } | { state: "sending" } | { state: "done" } | { state: "error"; message: string };

export function BookPicker({ whatsapp, phone, zoomUrl }: Props) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [minutes, setMinutes] = useState<Minutes>(30);
  const [zone, setZone] = useState<string | null>(null);
  const [slots, setSlots] = useState<Slots>({ state: "loading" });
  const [day, setDay] = useState<string | null>(null);
  const [start, setStart] = useState<string | null>(null);
  const [sent, setSent] = useState<Sent>({ state: "idle" });
  const [reload, setReload] = useState(0);

  // Browser-only values (the link's presets and the visitor's zone) are read after mount.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const m = q.get("mode");
    if (m === "whatsapp" || m === "phone" || m === "zoom") setMode(m);
    const l = Number(q.get("length"));
    if (l === 15 || l === 30 || l === 60) setMinutes(l);
    setZone(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  }, []);

  useEffect(() => {
    let live = true;
    setSlots({ state: "loading" });
    setStart(null);
    fetch(`/book/slots?length=${minutes}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((j: { slots: string[] }) => live && setSlots({ state: "ready", slots: j.slots }))
      .catch(() => live && setSlots({ state: "closed" }));
    return () => {
      live = false;
    };
  }, [minutes, reload]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Open slots grouped by the visitor's own calendar day.
  const days = useMemo(() => {
    if (slots.state !== "ready" || !zone) return [];
    const key = new Intl.DateTimeFormat("en-CA", { timeZone: zone });
    const map = new Map<string, string[]>();
    for (const s of slots.slots) {
      const k = key.format(new Date(s));
      map.set(k, [...(map.get(k) ?? []), s]);
    }
    return [...map.entries()].map(([k, list]) => ({ key: k, first: list[0], slots: list }));
  }, [slots, zone]);

  const activeDay = days.find((d) => d.key === day) ?? days[0];
  const chosen = MODES.find((m) => m.id === mode);

  if (sent.state === "done" && chosen && start && zone) {
    return (
      <section className={styles.done}>
        <h2 className={styles.doneTitle}>You&rsquo;re booked. See you then.</h2>
        <p className={styles.summary}>
          <strong>
            {longDate(start, zone)}, {time(start, zone)}
          </strong>{" "}
          {cityTime(zone)}. {chosen.label}, {minutes} minutes.
        </p>
        <p className={styles.summary}>{howItWorks(chosen.id, { whatsapp, phone, zoomUrl })}</p>
        <p className={styles.muted}>
          A calendar invite is on its way to your inbox. Plans change? Just decline it.
        </p>
      </section>
    );
  }

  return (
    <>
      <p className={styles.where}>
        I&rsquo;m usually based in Atlanta. No time-zone maths needed: every time below is in
        yours.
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
          {LENGTHS.map((l) => (
            <button
              key={l.minutes}
              type="button"
              role="radio"
              aria-checked={minutes === l.minutes}
              className={`${styles.length} ${minutes === l.minutes ? styles.selected : ""}`}
              onClick={() => setMinutes(l.minutes)}
            >
              <span className={styles.optionLabel}>{l.minutes} min</span>
              <span className={styles.optionBlurb}>{l.blurb}</span>
            </button>
          ))}
        </div>
      </section>

      {!chosen ? (
        <p className={styles.waiting}>Choose how we talk and the open times appear here.</p>
      ) : (
        <section className={styles.step}>
          <div className={styles.timeHead}>
            <h2 className={styles.stepTitle}>Pick a time</h2>
            {zone ? <ZonePicker zone={zone} onChange={setZone} /> : null}
          </div>

          {slots.state === "loading" || !zone ? (
            <p className={styles.muted}>Checking my calendar…</p>
          ) : slots.state === "closed" ? (
            <p className={styles.muted}>Booking opens very soon. Please check back shortly.</p>
          ) : days.length === 0 ? (
            <p className={styles.muted}>Nothing free in the next few weeks, sorry. Try a shorter call?</p>
          ) : (
            <>
              <div className={styles.days} role="radiogroup" aria-label="Day">
                {days.map((d) => (
                  <button
                    key={d.key}
                    type="button"
                    role="radio"
                    aria-checked={d.key === activeDay?.key}
                    className={`${styles.dayChip} ${d.key === activeDay?.key ? styles.selected : ""}`}
                    onClick={() => {
                      setDay(d.key);
                      setStart(null);
                    }}
                  >
                    <span className={styles.dayName}>{weekday(d.first, zone)}</span>
                    <span className={styles.dayDate}>{shortDate(d.first, zone)}</span>
                  </button>
                ))}
              </div>
              <div className={styles.times} role="radiogroup" aria-label="Time">
                {activeDay?.slots.map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={s === start}
                    className={`${styles.timeChip} ${s === start ? styles.selected : ""}`}
                    onClick={() => setStart(s)}
                  >
                    {time(s, zone)}
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {chosen && start && zone ? (
        <BookForm
          mode={chosen.id}
          label={chosen.label}
          minutes={minutes}
          start={start}
          zone={zone}
          sent={sent}
          onSubmit={async (fields) => {
            setSent({ state: "sending" });
            const r = await fetch("/book/submit", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ mode: chosen.id, length: minutes, start, ...fields }),
            }).catch(() => null);
            if (r?.ok) return setSent({ state: "done" });
            const j = (await r?.json().catch(() => null)) as { error?: string } | null;
            if (r?.status === 409) {
              setSent({ state: "error", message: "Someone just took that time. Please pick another." });
              setStart(null);
              setReload((n) => n + 1);
              return;
            }
            setSent({
              state: "error",
              message: r?.status === 400 && j?.error ? j.error : "That didn't go through. Please try again in a minute.",
            });
          }}
        />
      ) : null}

      <footer className={styles.footer}>I promise to be on time. My Wi-Fi makes no such promise.</footer>
    </>
  );
}

function BookForm(props: {
  mode: Mode;
  label: string;
  minutes: Minutes;
  start: string;
  zone: string;
  sent: Sent;
  onSubmit: (f: { name: string; email: string; phone: string; note: string }) => void;
}) {
  const { mode, label, minutes, start, zone, sent, onSubmit } = props;
  const needsPhone = mode !== "zoom";
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    onSubmit({
      name: String(f.get("name") ?? ""),
      email: String(f.get("email") ?? ""),
      phone: String(f.get("phone") ?? ""),
      note: String(f.get("note") ?? ""),
    });
  };
  return (
    <section className={styles.step}>
      <h2 className={styles.stepTitle}>Your details</h2>
      <p className={styles.summary}>
        <strong>
          {longDate(start, zone)}, {time(start, zone)}
        </strong>{" "}
        {cityTime(zone)}. {label}, {minutes} minutes.
      </p>
      <form className={styles.form} onSubmit={submit}>
        <label className={styles.field}>
          <span>Name</span>
          <input name="name" required autoComplete="name" maxLength={120} />
        </label>
        <label className={styles.field}>
          <span>Email</span>
          <input name="email" type="email" required autoComplete="email" maxLength={200} />
        </label>
        {needsPhone ? (
          <label className={styles.field}>
            <span>{mode === "whatsapp" ? "WhatsApp number" : "Phone number"}</span>
            <input name="phone" type="tel" required autoComplete="tel" placeholder="With country code, e.g. +44 7700 900123" />
          </label>
        ) : null}
        <label className={styles.field}>
          <span>
            What would you like to talk about? <em className={styles.optional}>Optional</em>
          </span>
          <textarea name="note" rows={3} maxLength={2000} />
        </label>
        {sent.state === "error" ? <p className={styles.error}>{sent.message}</p> : null}
        <button type="submit" className={styles.submit} disabled={sent.state === "sending"}>
          {sent.state === "sending" ? "Booking…" : "Book it"}
        </button>
      </form>
    </section>
  );
}

/** "Showing times for London (GMT)" with a change link that opens a zone list. */
function ZonePicker({ zone, onChange }: { zone: string; onChange: (z: string) => void }) {
  const zones = useMemo(() => {
    const all = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
    return all.includes(zone) ? all : [zone, ...all];
  }, [zone]);
  return (
    <label className={styles.zone}>
      <span>Times in</span>
      <select value={zone} onChange={(e) => onChange(e.target.value)} aria-label="Your time zone">
        {zones.map((z) => (
          <option key={z} value={z}>
            {zoneName(z)}
          </option>
        ))}
      </select>
    </label>
  );
}

const fmt = (iso: string, zone: string, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(undefined, { timeZone: zone, ...o }).format(new Date(iso));
const weekday = (iso: string, zone: string) => fmt(iso, zone, { weekday: "short" });
const shortDate = (iso: string, zone: string) => fmt(iso, zone, { day: "numeric", month: "short" });
const longDate = (iso: string, zone: string) => fmt(iso, zone, { weekday: "long", day: "numeric", month: "long" });
const time = (iso: string, zone: string) => fmt(iso, zone, { hour: "numeric", minute: "2-digit" });

/** "London time", "Sydney time". */
const cityTime = (zone: string) => `${zone.split("/").pop()?.replace(/_/g, " ") ?? zone} time`;

/** "London (GMT)", "Sydney (GMT+11)". */
function zoneName(zone: string): string {
  const city = zone.split("/").pop()?.replace(/_/g, " ") ?? zone;
  try {
    const off = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "shortOffset" })
      .formatToParts(new Date())
      .find((p) => p.type === "timeZoneName")?.value;
    return off ? `${city} (${off})` : city;
  } catch {
    return city;
  }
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
      "I'll call you on WhatsApp at the time."
    );
  }
  if (mode === "phone") {
    return c.phone ? (
      <>
        I&rsquo;ll ring you at the time. If you&rsquo;d rather ring me, I&rsquo;m on{" "}
        <a href={`tel:+${digits(c.phone)}`}>{c.phone}</a>.
      </>
    ) : (
      "I'll ring you at the time."
    );
  }
  return c.zoomUrl ? (
    <>
      At the time, join me in{" "}
      <a href={c.zoomUrl} target="_blank" rel="noopener noreferrer">
        my Zoom room
      </a>
      . The link is in your invite too.
    </>
  ) : (
    "The Zoom link is in your invite."
  );
}
