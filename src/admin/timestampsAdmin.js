import { getToken } from "./auth";
import { adminPost } from "./adminPost";

const CHECK_EVERY_MS = 4000;
const START_LIMIT_MS = 45_000;
const FINISH_LIMIT_MS = 7 * 60_000;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const loadShows = () => adminPost("timestamps", { action: "shows" });

// Starts the draft in the background, then checks back until it's done.
export async function writeTimestamps(videoId, transcript) {
    const job = crypto.randomUUID();
    // Not adminPost: a background function answers with an empty 202.
    const response = await fetch("/.netlify/functions/write-timestamps", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${getToken() ?? ""}`,
        },
        body: JSON.stringify({ job, videoId, transcript }),
    });
    if (response.status !== 202) throw new Error(`The site couldn't start writing (${response.status}).`);

    const started = Date.now();
    let failedChecks = 0;
    for (;;) {
        await wait(CHECK_EVERY_MS);
        const waited = Date.now() - started;
        let result = null;
        try {
            result = await adminPost("timestamps", { action: "result", job });
            failedChecks = 0;
        } catch (error) {
            // One dropped check doesn't matter; the draft is still being written.
            if (!getToken() || ++failedChecks === 5) throw error;
        }
        if (result?.status === "done") {
            if (result.error) throw new Error(result.error);
            return result.text;
        }
        if (result?.status === "waiting" && waited > START_LIMIT_MS) {
            throw new Error("The site accepted the job but never started it. Netlify's function log for write-timestamps will say why.");
        }
        if (waited > FINISH_LIMIT_MS) {
            throw new Error("Still no answer after seven minutes, so this stopped waiting. Try the pasted transcript instead.");
        }
    }
}
