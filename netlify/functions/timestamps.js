// For the Timestamps screen, admin only. The writing is in write-timestamps.js.
//
// POST { action: "shows" }        the shows to pick from
// POST { action: "result", job }  a draft's status: "waiting", "working" or "done"
import { getStore } from "@netlify/blobs";
import { isAdmin, json } from "../lib/http.js";
import { isJob, jobStore } from "../lib/timestamps.js";
import { fetchAllVideos, fetchRecentUploads } from "../lib/youtube.js";

async function loadShows() {
    const key = process.env.YOUTUBE_API_KEY;
    // The show playlist can lag behind a live show, so the newest uploads are added.
    const [episodes, recent] = await Promise.all([
        fetchAllVideos({ key, playlistId: process.env.YOUTUBE_PLAYLIST_ID }),
        fetchRecentUploads({ key, channelId: process.env.YOUTUBE_CHANNEL_ID }),
    ]);
    const byId = new Map([...recent, ...episodes].map((video) => [video.videoId, video]));
    const videos = [...byId.values()].sort(
        (a, b) => new Date(b.publishedAt) - new Date(a.publishedAt),
    );
    return { videos, hasKey: Boolean(process.env.GEMINI_API_KEY) };
}

async function readResult(job, context) {
    const store = getStore(jobStore(context));
    const result = await store.get(job, { type: "json" });
    if (result?.status === "done") await store.delete(job);
    return result ?? { status: "waiting" };
}

export default async function handler(request, context) {
    if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
    try {
        if (!(await isAdmin(request))) return json({ error: "Please log in again." }, 401);
        const { action, job } = await request.json().catch(() => ({}));
        if (action === "shows") return json(await loadShows());
        if (action === "result" && isJob(job)) return json(await readResult(job, context));
        return json({ error: "Unknown action." }, 400);
    } catch (error) {
        // error.message only: the full axios error includes the API key.
        console.error("Timestamps failed:", error.message);
        return json({ error: "Something went wrong on the site's side. Try again in a minute." }, 500);
    }
}
