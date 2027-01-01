// Reads the show's episodes from the YouTube Data API.
import axios from "axios";
import { durationSeconds } from "./timestamps.js";

const API = "https://www.googleapis.com/youtube/v3";
const HIDDEN_TITLES = ["Private video", "Deleted video"];
const MAX_PAGES = 40; // 2,000 videos; only a guard against an endless loop

const bestThumbnail = (thumbnails) =>
    (thumbnails?.maxres ?? thumbnails?.high ?? thumbnails?.medium)?.url;

// YouTube's search endpoint, unlike the playlist one, returns escaped text.
const decodeEntities = (text = "") =>
    text
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&");

export function toVideo({ snippet, contentDetails, status }) {
    const videoId = snippet?.resourceId?.videoId;
    if (!videoId || HIDDEN_TITLES.includes(snippet.title)) return null;
    if (snippet.liveBroadcastContent === "upcoming") return null;
    // Never publish a page for something that isn't public on YouTube.
    if (status?.privacyStatus && status.privacyStatus !== "public") return null;

    return {
        videoId,
        title: snippet.title,
        description: snippet.description ?? "",
        thumbnail: bestThumbnail(snippet.thumbnails),
        // snippet.publishedAt is when the video joined the playlist.
        publishedAt: contentDetails?.videoPublishedAt ?? snippet.publishedAt,
    };
}

// When each live show actually aired. YouTube's publish date is when the replay
// went up, usually the next morning. Without these the publish date is used.
async function fetchStartTimes({ key, ids, get }) {
    const startTimes = new Map();
    try {
        for (let i = 0; i < ids.length; i += 50) {
            const { data } = await get(`${API}/videos`, {
                params: {
                    part: "liveStreamingDetails",
                    id: ids.slice(i, i + 50).join(","),
                    maxResults: 50,
                    key,
                },
            });
            data.items?.forEach(({ id, liveStreamingDetails }) => {
                const start = liveStreamingDetails?.actualStartTime;
                if (start) startTimes.set(id, start);
            });
        }
    } catch (error) {
        console.error("Show start times failed:", error.message);
    }
    return startTimes;
}

export async function fetchAllVideos({ key, playlistId, get = axios.get }) {
    const items = [];
    let pageToken;

    for (let page = 0; page < MAX_PAGES; page++) {
        const { data } = await get(`${API}/playlistItems`, {
            params: {
                part: "snippet,contentDetails,status",
                maxResults: 50,
                playlistId,
                key,
                pageToken,
            },
        });
        items.push(...(data.items ?? []));
        pageToken = data.nextPageToken;
        if (!pageToken) break;
    }

    const byId = new Map();
    items
        .map(toVideo)
        .filter(Boolean)
        .forEach((video) => byId.set(video.videoId, video));
    const startTimes = await fetchStartTimes({ key, ids: [...byId.keys()], get });
    return [...byId.values()]
        .map((video) => ({
            ...video,
            publishedAt: startTimes.get(video.videoId) ?? video.publishedAt,
        }))
        .sort(
            (a, b) => new Date(b.publishedAt) - new Date(a.publishedAt),
        );
}

const SHORTEST_SHOW_SECONDS = 4 * 60; // leaves out Shorts

// The channel's newest finished shows, whether or not they're in the playlist yet.
export async function fetchRecentUploads({ key, channelId, get = axios.get }) {
    const { data: uploads } = await get(`${API}/playlistItems`, {
        params: {
            part: "contentDetails",
            maxResults: 50,
            playlistId: channelId.replace(/^UC/, "UU"), // every channel's uploads playlist
            key,
        },
    });
    const ids = (uploads.items ?? []).map((item) => item.contentDetails.videoId);
    if (!ids.length) return [];
    const { data } = await get(`${API}/videos`, {
        params: {
            part: "snippet,contentDetails,status,liveStreamingDetails",
            id: ids.join(","),
            maxResults: 50,
            key,
        },
    });
    return (data.items ?? [])
        .filter(({ snippet, contentDetails, status }) =>
            snippet.liveBroadcastContent === "none" &&
            status.privacyStatus === "public" &&
            durationSeconds(contentDetails.duration) >= SHORTEST_SHOW_SECONDS)
        .map(({ id, snippet, liveStreamingDetails }) => ({
            videoId: id,
            title: snippet.title,
            description: snippet.description ?? "",
            thumbnail: bestThumbnail(snippet.thumbnails),
            publishedAt: liveStreamingDetails?.actualStartTime ?? snippet.publishedAt,
        }));
}

export async function fetchLiveStream({ key, channelId, get = axios.get }) {
    const { data } = await get(`${API}/search`, {
        params: {
            part: "snippet",
            channelId,
            eventType: "live",
            type: "video",
            key,
        },
    });
    const item = data.items?.[0];
    if (!item) return null;

    return {
        videoId: item.id.videoId,
        title: decodeEntities(item.snippet.title),
        description: decodeEntities(item.snippet.description),
        thumbnail: bestThumbnail(item.snippet.thumbnails),
        publishedAt: item.snippet.publishedAt,
        isLive: true,
    };
}
