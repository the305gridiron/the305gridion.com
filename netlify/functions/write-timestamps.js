// POST { job, videoId, transcript? }, admin only: draft a show's timestamps with Gemini.
//
// Gemini can take minutes on a full show, so this is a background function: Netlify
// answers 202 right away and lets it run for up to 15 minutes. The result is left in
// Netlify Blobs under the job's name, where the screen asks timestamps.js for it.
import { getStore } from "@netlify/blobs";
import { isAdmin } from "../lib/http.js";
import {
    TimestampError,
    durationSeconds,
    formatChapters,
    isJob,
    jobStore,
    readTranscript,
} from "../lib/timestamps.js";
import { writeTimestamps } from "../lib/writeTimestamps.js";

async function getVideo(id) {
    const params = new URLSearchParams({
        part: "snippet,contentDetails", id, key: process.env.YOUTUBE_API_KEY,
    });
    const response = await fetch(`https://www.googleapis.com/youtube/v3/videos?${params}`, {
        signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new TimestampError(`YouTube wouldn't give the show's details (${response.status}).`);
    const video = (await response.json()).items?.[0];
    if (video?.snippet.channelId !== process.env.YOUTUBE_CHANNEL_ID) {
        throw new TimestampError("That video isn't on the channel.");
    }
    return video;
}

async function write({ videoId, transcript }) {
    if (!/^[\w-]{11}$/.test(videoId ?? "")) throw new TimestampError("Pick a show first.");
    const words = transcript ? readTranscript(transcript) : null;
    const { snippet, contentDetails } = await getVideo(videoId);
    const chapters = await writeTimestamps({
        key: process.env.GEMINI_API_KEY,
        videoId,
        title: snippet.title,
        description: snippet.description,
        duration: durationSeconds(contentDetails.duration),
        transcript: words,
    });
    if (!chapters.length) throw new TimestampError("Gemini answered without any usable timestamps. Try again.");
    return { text: formatChapters(chapters) };
}

// Nobody sees what this returns, and Netlify runs it again if it throws.
export default async function handler(request, context) {
    const body = await request.json().catch(() => ({}));
    if (!isJob(body.job) || !(await isAdmin(request).catch(() => false))) return;

    const store = getStore(jobStore(context));
    await store.setJSON(body.job, { status: "working" });
    const result = await write(body).catch((error) => {
        console.error("Timestamps failed:", error.message);
        return {
            error: error instanceof TimestampError
                ? error.message
                : `Something broke on the site's side: ${error.message}`,
        };
    });
    await store.setJSON(body.job, { status: "done", ...result });
}

export const config = { background: true };
