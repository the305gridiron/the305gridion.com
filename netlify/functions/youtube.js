// Every public episode in the playlist, newest first, plus the live show when one is on.
//
// GET                          public: the episodes
// POST { action: "refresh" }   admin: read YouTube again and show everyone the result
import { getStore } from "@netlify/blobs";
import { purgeCache } from "@netlify/functions";
import {
    MAX_AGE_SECONDS,
    getEpisodes,
    refreshEpisodes,
} from "../lib/episodeStore.js";
import { isAdmin, json } from "../lib/http.js";
import { fetchAllVideos, fetchLiveStream } from "../lib/youtube.js";

const CACHE_TAG = "episodes";

// Netlify keeps one shared copy for half an hour, and hands out the old one while
// it fetches the next. That keeps us far inside YouTube's daily request limit.
const CDN_CACHE = {
    "Cache-Control": "public, max-age=0, must-revalidate",
    "Netlify-CDN-Cache-Control": `public, durable, s-maxage=${MAX_AGE_SECONDS}, stale-while-revalidate=3600`,
    "Netlify-Cache-Tag": CACHE_TAG,
};

async function fetchFromYoutube() {
    const key = process.env.YOUTUBE_API_KEY;
    const [allVideos, liveStream] = await Promise.all([
        fetchAllVideos({ key, playlistId: process.env.YOUTUBE_PLAYLIST_ID }),
        // The episode list still works when the live check doesn't.
        fetchLiveStream({ key, channelId: process.env.YOUTUBE_CHANNEL_ID }).catch((error) => {
            console.error("Live check failed:", error.message);
            return null;
        }),
    ]);
    return {
        liveStream,
        videos: allVideos.filter((v) => v.videoId !== liveStream?.videoId),
    };
}

async function refresh(store) {
    const episodes = await refreshEpisodes(store, fetchFromYoutube);
    try {
        await purgeCache({ tags: [CACHE_TAG] });
        return json({ episodes, isLive: true });
    } catch (error) {
        console.error("Clearing the shared copy failed:", error.message);
        return json({ episodes, isLive: false });
    }
}

export default async function handler(request, context) {
    try {
        const isGet = request.method === "GET";
        if (!isGet && request.method !== "POST") return json({ error: "Method not allowed." }, 405);
        if (!isGet && !(await isAdmin(request))) return json({ error: "Please log in again." }, 401);

        // Deploy previews get their own copy, so testing one never changes the live site.
        const store = getStore({
            name: `episodes-${context.deploy?.context ?? "dev"}`,
            consistency: "strong",
        });
        if (isGet) return json(await getEpisodes(store, fetchFromYoutube), 200, CDN_CACHE);

        const { action } = await request.json().catch(() => ({}));
        if (action === "refresh") return await refresh(store);
        return json({ error: "Unknown action." }, 400);
    } catch (error) {
        // error.message only: the full axios error includes the API key.
        console.error("Episodes failed:", error.message);
        return json({ error: "YouTube didn't respond. Try again in a minute." }, 500);
    }
}
