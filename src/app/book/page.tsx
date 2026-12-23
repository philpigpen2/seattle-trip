import type { Metadata } from "next";
import { BOOKING_LINKS, PHONE, WHATSAPP, ZOOM_URL } from "@/lib/book-config";
import { BookPicker } from "./BookPicker";
import styles from "./book.module.css";

export const metadata: Metadata = {
  title: "Book a call with Phil",
  description: "Pick WhatsApp, phone or Zoom, and a time that suits you.",
  robots: { index: false, follow: false },
};

/**
 * philiplaney.com/book: Phil's personal booking page. The visitor picks how to talk and
 * for how long, then picks a time on the matching Google booking page, embedded here.
 * Settings live in src/lib/book-config.ts.
 */
export default function BookPage() {
  return (
    <main className={styles.page}>
      <section className={styles.intro}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/book/phil.jpg" alt="Phil Laney" width={120} height={120} className={styles.photo} />
        <div>
          <h1 className={styles.title}>Hi, I&rsquo;m Phil.</h1>
          <p className={styles.lede}>
            I run Blended Teaching and I&rsquo;m happy to talk about work, or almost anything
            else. Choose how we talk and for how long, then grab a time.
          </p>
        </div>
      </section>

      <BookPicker links={BOOKING_LINKS} whatsapp={WHATSAPP} phone={PHONE} zoomUrl={ZOOM_URL} />
    </main>
  );
}
