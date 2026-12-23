import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy · philiplaney.com",
  description: "What the booking page on philiplaney.com keeps, and why.",
};

const wrap = { minHeight: "100vh", background: "#FAF9F5", color: "#1F1E1D", font: "17px/1.6 system-ui, -apple-system, sans-serif" } as const;
const main = { maxWidth: "38rem", margin: "0 auto", padding: "3rem 1.5rem" } as const;
const muted = { color: "#5E5D59" } as const;

/** philiplaney.com/privacy: plain privacy note for the booking page (linked from Google's consent screen). */
export default function PrivacyPage() {
  return (
    <div style={wrap}>
      <main style={main}>
        <h1 style={{ fontSize: "1.8rem", margin: "0 0 1rem" }}>Privacy</h1>
        <p>
          This covers the booking page at <a href="/book">philiplaney.com/book</a>, where you can book a call with
          Phil.
        </p>

        <h2 style={{ fontSize: "1.2rem", marginTop: "2rem" }}>What is kept</h2>
        <p>
          When you book, the page keeps what you type in: your name, email address, phone or WhatsApp number (if you
          choose a phone or WhatsApp call), your note, and the time you picked. These go into a calendar invite between
          you and Phil. That is the only place they are stored.
        </p>

        <h2 style={{ fontSize: "1.2rem", marginTop: "2rem" }}>What it is used for</h2>
        <p>
          Only to set up and hold the call. Nothing is sold, shared with anyone else, or used for marketing. There are no
          advertising trackers. A bot check runs when you press &ldquo;Book it&rdquo; to keep out spam.
        </p>

        <h2 style={{ fontSize: "1.2rem", marginTop: "2rem" }}>Phil&rsquo;s calendar</h2>
        <p>
          The page connects to Phil&rsquo;s own Google Calendar only, and uses it only to see when he is free and to
          add bookings. It never has access to your calendar.
        </p>

        <h2 style={{ fontSize: "1.2rem", marginTop: "2rem" }}>Changing or removing a booking</h2>
        <p>
          Decline the calendar invite to cancel. To have your details removed, reply to the invite and say so.
        </p>

        <p style={{ ...muted, marginTop: "2.5rem" }}>Last updated 23 December 2026.</p>
      </main>
    </div>
  );
}
