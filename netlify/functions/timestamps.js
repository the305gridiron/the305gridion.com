// POST, admin only: the shows the Timestamps screen can pick from. The writing
// itself is in edge-functions/write-timestamps.js.
import { isAdmin, json } from "../lib/http.js";
import { fetchAllVideos, fetchRecentUploads } from "../lib/youtube.js";

export default async function handler(request) {
    if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
    try {
        if (!(await isAdmin(request))) return json({ error: "Please log in again." }, 401);

        // The show playlist can lag behind a live show, so the newest uploads are added.
        const key = process.env.YOUTUBE_API_KEY;
        const [episodes, recent] = await Promise.all([
            fetchAllVideos({ key, playlistId: process.env.YOUTUBE_PLAYLIST_ID }),
            fetchRecentUploads({ key, channelId: process.env.YOUTUBE_CHANNEL_ID }),
        ]);
        const byId = new Map([...recent, ...episodes].map((video) => [video.videoId, video]));
        const videos = [...byId.values()].sort(
            (a, b) => new Date(b.publishedAt) - new Date(a.publishedAt),
        );
        return json({ videos, hasKey: Boolean(process.env.GEMINI_API_KEY) });
    } catch (error) {
        // error.message only: the full axios error includes the API key.
        console.error("Timestamps failed:", error.message);
        return json({ error: "Your shows didn't load. Try again in a minute." }, 500);
    }
}
