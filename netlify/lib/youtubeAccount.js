// The channel's own YouTube access: a one-time Google sign-in, then reading
// captions and saving descriptions. The public API key can't do either.
//
// The sign-in is kept in Netlify Blobs and is useless without GOOGLE_CLIENT_SECRET.
// Nothing secret belongs in this repository, which is public.
import { randomBytes } from "node:crypto";
import { TimestampError } from "./timestamps.js";

const API = "https://www.googleapis.com/youtube/v3";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/youtube.force-ssl";
const SIGN_IN_MINUTES = 10;
const CONNECTION = "connection";
const SIGN_IN = "sign-in";

export const CALLBACK_PATH = "/.netlify/functions/youtube-callback";

const credentials = () => ({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
});

async function requestToken(params) {
    const response = await fetch(TOKEN_URL, {
        method: "POST",
        body: new URLSearchParams({ ...credentials(), ...params }),
        signal: AbortSignal.timeout(10_000),
    });
    return { ok: response.ok, data: await response.json().catch(() => ({})) };
}

async function call(token, path, params, options = {}) {
    const response = await fetch(`${API}/${path}?${new URLSearchParams(params)}`, {
        ...options,
        headers: { Authorization: `Bearer ${token}`, ...options.headers },
        signal: AbortSignal.timeout(20_000),
    });
    if (response.ok) return response;
    const { error } = await response.json().catch(() => ({}));
    const reason = error?.errors?.[0]?.reason;
    console.error("YouTube said no:", path, response.status, reason, error?.message);
    throw new TimestampError(
        reason === "quotaExceeded"
            ? "The site has used up its YouTube requests for today. Try again tomorrow."
            : `YouTube wouldn't do that${error?.message ? `: ${error.message.replace(/<[^>]+>/g, "")}` : "."}`,
    );
}

export const isConnected = async (store) => Boolean(await store.get(CONNECTION));

// Only an admin can start a sign-in, and each start works once.
export async function startSignIn(store, origin) {
    const state = randomBytes(24).toString("hex");
    await store.setJSON(SIGN_IN, { state, expires: Date.now() + SIGN_IN_MINUTES * 60_000 });
    return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
        client_id: credentials().client_id,
        redirect_uri: origin + CALLBACK_PATH,
        response_type: "code",
        scope: SCOPE,
        access_type: "offline",
        prompt: "consent",
        state,
    })}`;
}

export async function finishSignIn(store, { origin, code, state }) {
    const started = await store.get(SIGN_IN, { type: "json" });
    if (!code || !state || started?.state !== state || started.expires < Date.now()) return "expired";
    await store.delete(SIGN_IN);

    const { ok, data } = await requestToken({
        grant_type: "authorization_code",
        code,
        redirect_uri: origin + CALLBACK_PATH,
    });
    if (!ok || !data.refresh_token) {
        console.error("Google sign-in failed:", data.error, data.error_description);
        return "failed";
    }

    // Someone with several channels can pick the wrong one on Google's screen.
    const response = await call(data.access_token, "channels", { part: "id", mine: "true" });
    const { items = [] } = await response.json();
    if (!items.some(({ id }) => id === process.env.YOUTUBE_CHANNEL_ID)) return "wrong-channel";

    await store.setJSON(CONNECTION, { refreshToken: data.refresh_token });
    return "connected";
}

export async function getAccessToken(store) {
    const connection = await store.get(CONNECTION, { type: "json" });
    if (!connection) throw new TimestampError("Connect YouTube first.");
    const { ok, data } = await requestToken({
        grant_type: "refresh_token",
        refresh_token: connection.refreshToken,
    });
    if (ok) return data.access_token;
    console.error("Google token refresh failed:", data.error, data.error_description);
    if (data.error === "invalid_grant") {
        await store.delete(CONNECTION);
        throw new TimestampError("The YouTube sign-in has ended. Reload this page and connect again.");
    }
    throw new TimestampError("Google didn't respond. Try again in a minute.");
}

export async function getVideo(token, id) {
    const response = await call(token, "videos", { part: "snippet,contentDetails", id });
    const video = (await response.json()).items?.[0];
    if (!video || video.snippet.channelId !== process.env.YOUTUBE_CHANNEL_ID) {
        throw new TimestampError("That video isn't on the channel.");
    }
    return video;
}

export async function downloadCaptions(token, videoId) {
    const list = await call(token, "captions", { part: "snippet", videoId });
    const tracks = ((await list.json()).items ?? []).filter(
        ({ snippet }) => snippet.language?.startsWith("en") && snippet.status === "serving",
    );
    // Captions someone corrected by hand beat the automatic ones.
    const track = tracks.find(({ snippet }) => snippet.trackKind.toLowerCase() !== "asr") ?? tracks[0];
    if (!track) {
        throw new TimestampError(
            "YouTube hasn't finished this show's captions yet. They can take a few hours after a live show.",
        );
    }
    return (await call(token, `captions/${track.id}`, { tfmt: "srt" })).text();
}

// YouTube blanks any snippet field that's left out, so everything that can be
// edited is sent back as it was.
export async function saveDescription(token, { id, snippet }, description) {
    const kept = Object.fromEntries(
        ["title", "categoryId", "tags", "defaultLanguage", "defaultAudioLanguage"]
            .filter((field) => snippet[field] !== undefined)
            .map((field) => [field, snippet[field]]),
    );
    await call(token, "videos", { part: "snippet" }, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, snippet: { ...kept, description } }),
    });
}
