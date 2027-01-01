// Every public episode, newest first, plus the live show when one is on.
import { fetchAllVideos, fetchLiveStream } from "../lib/youtube.js";

const key = process.env.YOUTUBE_API_KEY;
const playlistId = process.env.YOUTUBE_PLAYLIST_ID;
const channelId = process.env.YOUTUBE_CHANNEL_ID;

const CACHE_SECONDS = 30 * 60;
let cachedData = null;
let cachedAt = 0;

const respond = (data, headers = {}) => ({
    statusCode: 200,
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(data),
});

// Netlify keeps one shared copy for half an hour, and hands out the old one while
// it fetches the next. That keeps us far inside YouTube's daily request limit.
const CDN_CACHE = {
    "Cache-Control": "public, max-age=0, must-revalidate",
    "Netlify-CDN-Cache-Control": `public, durable, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=3600`,
};

export async function handler(event) {
    const forceRefresh = event.queryStringParameters?.force === "true";
    const cacheHeaders = forceRefresh ? {} : CDN_CACHE;

    if (
        !forceRefresh &&
        cachedData &&
        Date.now() - cachedAt < CACHE_SECONDS * 1000
    ) {
        return respond(cachedData, cacheHeaders);
    }

    try {
        const [allVideos, liveStream] = await Promise.all([
            fetchAllVideos({ key, playlistId }),
            // The episode list still works when the live check doesn't.
            fetchLiveStream({ key, channelId }).catch((error) => {
                console.error("Live check failed:", error.message);
                return null;
            }),
        ]);

        cachedData = {
            liveStream,
            videos: allVideos.filter((v) => v.videoId !== liveStream?.videoId),
        };
        cachedAt = Date.now();
        return respond(cachedData, cacheHeaders);
    } catch (error) {
        // error.message only: the full axios error includes the API key.
        console.error("Failed to fetch videos:", error.message);
        if (cachedData) return respond(cachedData);
        return {
            statusCode: 500,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ error: "Failed to fetch videos" }),
        };
    }
}
