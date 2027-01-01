// POST { videoId, transcript? }, admin only: draft a show's timestamps with Gemini.
//
// Gemini can take minutes on a full show. A regular function is stopped after 60
// seconds, so this is an edge function: it answers right away, sends a space every
// few seconds to keep the connection open, then the JSON. By then the status has
// gone out as 200, so problems arrive as { error }.
import { isAdmin, json } from "../lib/http.js";
import {
    TimestampError,
    durationSeconds,
    formatChapters,
    readTranscript,
} from "../lib/timestamps.js";
import { writeTimestamps } from "../lib/writeTimestamps.js";

const KEEP_ALIVE_MS = 5000;
const env = (name) => globalThis.Netlify.env.get(name);

async function getVideo(id) {
    const params = new URLSearchParams({ part: "snippet,contentDetails", id, key: env("YOUTUBE_API_KEY") });
    const response = await fetch(`https://www.googleapis.com/youtube/v3/videos?${params}`, {
        signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`YouTube answered ${response.status}`);
    const video = (await response.json()).items?.[0];
    if (video?.snippet.channelId !== env("YOUTUBE_CHANNEL_ID")) {
        throw new TimestampError("That video isn't on the channel.");
    }
    return video;
}

async function write({ videoId, transcript }) {
    if (!/^[\w-]{11}$/.test(videoId ?? "")) throw new TimestampError("Pick a show first.");
    const words = transcript ? readTranscript(transcript) : null;
    const { snippet, contentDetails } = await getVideo(videoId);
    const chapters = await writeTimestamps({
        key: env("GEMINI_API_KEY"),
        videoId,
        title: snippet.title,
        description: snippet.description,
        duration: durationSeconds(contentDetails.duration),
        transcript: words,
    });
    return { text: formatChapters(chapters) };
}

export default async function handler(request) {
    if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
    let body;
    try {
        if (!(await isAdmin(request))) return json({ error: "Please log in again." }, 401);
        body = await request.json();
    } catch (error) {
        console.error("Timestamps failed:", error.message);
        return json({ error: "Something went wrong on the site's side. Try again in a minute." }, 500);
    }

    const encoder = new TextEncoder();
    let timer;
    const stream = new ReadableStream({
        async start(controller) {
            const send = (text) => controller.enqueue(encoder.encode(text));
            send(" ");
            timer = setInterval(() => send(" "), KEEP_ALIVE_MS);
            const result = await write(body).catch((error) => {
                if (error instanceof TimestampError) return { error: error.message };
                console.error("Timestamps failed:", error.message);
                return { error: "Something went wrong on the site's side. Try again in a minute." };
            });
            clearInterval(timer);
            try {
                send(JSON.stringify(result));
                controller.close();
            } catch {
                // The person left the page.
            }
        },
        cancel: () => clearInterval(timer),
    });
    return new Response(stream, {
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
}

export const config = { path: "/api/write-timestamps" };
