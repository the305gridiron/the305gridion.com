// Writes show timestamps and saves them to the video's description on YouTube.
// Admins only. Saving changes the real channel, on deploy previews too.
//
// POST { action: "start" }                           what's set up, and the videos to pick from
// POST { action: "connect" }                         the Google sign-in address
// POST { action: "write", videoId, transcript? }     draft timestamps; changes nothing
// POST { action: "save", videoId, text, description } put them in the description
// POST { action: "undo", videoId }                   put back the description from before the last save
import { getStore } from "@netlify/blobs";
import { isAdmin, json } from "../lib/http.js";
import {
    TimestampError,
    durationSeconds,
    formatChapters,
    parseChapters,
    placeTimestamps,
    readTranscript,
} from "../lib/timestamps.js";
import { writeTimestamps } from "../lib/writeTimestamps.js";
import { fetchAllVideos, fetchRecentUploads } from "../lib/youtube.js";
import {
    downloadCaptions,
    getAccessToken,
    getVideo,
    isConnected,
    saveDescription,
    startSignIn,
} from "../lib/youtubeAccount.js";

const SETTINGS = ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "ANTHROPIC_API_KEY"];
const undoKey = (videoId) => `undo/${videoId}`;

// The show playlist can lag behind a live show, so the newest uploads are added.
async function listVideos() {
    const key = process.env.YOUTUBE_API_KEY;
    const [episodes, recent] = await Promise.all([
        fetchAllVideos({ key, playlistId: process.env.YOUTUBE_PLAYLIST_ID }),
        fetchRecentUploads({ key, channelId: process.env.YOUTUBE_CHANNEL_ID }),
    ]);
    const byId = new Map([...recent, ...episodes].map((video) => [video.videoId, video]));
    return [...byId.values()]
        .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt))
        .map(({ videoId, title, description, publishedAt }) => ({
            videoId, title, description, publishedAt,
        }));
}

async function run(body, store, origin) {
    const { action, videoId } = body;
    if (action === "start") {
        const [connected, videos] = await Promise.all([isConnected(store), listVideos()]);
        return { missing: SETTINGS.filter((name) => !process.env[name]), connected, videos };
    }
    if (action === "connect") return { url: await startSignIn(store, origin) };

    if (!["write", "save", "undo"].includes(action)) throw new TimestampError("Unknown action.");
    if (!/^[\w-]{11}$/.test(videoId ?? "")) throw new TimestampError("Pick a show first.");
    const token = await getAccessToken(store);
    const video = await getVideo(token, videoId);
    const { title, description } = video.snippet;
    const duration = durationSeconds(video.contentDetails.duration);

    if (action === "write") {
        const transcript = readTranscript(body.transcript || (await downloadCaptions(token, videoId)));
        const chapters = await writeTimestamps({ title, description, duration, transcript });
        return { text: formatChapters(chapters), description };
    }

    if (action === "save") {
        // Josh may have edited the description since this screen read it.
        if (description !== body.description) {
            throw new TimestampError(
                "The description changed on YouTube since you opened this. Reload the page and try again.",
            );
        }
        const updated = placeTimestamps(description, parseChapters(body.text ?? "", duration));
        await store.setJSON(undoKey(videoId), { before: description, after: updated });
        await saveDescription(token, video, updated);
        return { description: updated };
    }

    const saved = await store.get(undoKey(videoId), { type: "json" });
    if (!saved || description !== saved.after) {
        throw new TimestampError(
            "The description has changed on YouTube since that save, so it was left alone.",
        );
    }
    await saveDescription(token, video, saved.before);
    await store.delete(undoKey(videoId));
    return { description: saved.before };
}

export default async function handler(request) {
    if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
    try {
        if (!(await isAdmin(request))) return json({ error: "Please log in again." }, 401);
        const body = await request.json().catch(() => ({}));
        const store = getStore({ name: "youtube-account", consistency: "strong" });
        return json(await run(body, store, new URL(request.url).origin));
    } catch (error) {
        if (error instanceof TimestampError) return json({ error: error.message }, 422);
        // error.message only: the full axios error includes the API key.
        console.error("Timestamps failed:", error.message);
        return json({ error: "Something went wrong on the site's side. Try again in a minute." }, 500);
    }
}
