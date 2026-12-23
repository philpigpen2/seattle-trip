import { initBotId } from "botid/client/core";

// Invisible bot check (Vercel BotID) on the booking page's submit. No puzzle, no keys.
initBotId({
  protect: [{ path: "/book/submit", method: "POST" }],
});
