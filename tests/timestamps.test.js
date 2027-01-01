import assert from "node:assert/strict";
import process from "node:process";
import test from "node:test";
import {
    currentTimestamps,
    durationSeconds,
    formatChapters,
    parseChapters,
    placeTimestamps,
    readTranscript,
} from "../netlify/lib/timestamps.js";
import { tidy, writeTimestamps } from "../netlify/lib/writeTimestamps.js";
import { fetchRecentUploads } from "../netlify/lib/youtube.js";
import { finishSignIn, saveDescription, startSignIn } from "../netlify/lib/youtubeAccount.js";

const LIST = "00:00 - Intro\n03:25 - The Bills\n1:08:35 - Predictions";
const BEFORE = "Two teams!\n\n- LIVE at 7:30 PM ET\n- Website: https://The305Gridiron.com";
const AFTER = "#MiamiDolphins #FinsUp\n\n🎙️ New to streaming? https://streamyard.com";
const BLOCK = `⏰ Time Stamps\n${LIST}`;

const place = (description, text = LIST) => placeTimestamps(description, parseChapters(text));

test("timestamps go above the hashtags and leave the rest alone", () => {
    assert.equal(place(`${BEFORE}\n\n${AFTER}`), `${BEFORE}\n\n${BLOCK}\n\n${AFTER}`);
    assert.equal(place("Hi\n#NFL #AFC East #FinsUp"), `Hi\n\n${BLOCK}\n\n#NFL #AFC East #FinsUp`);
    assert.equal(place(BEFORE), `${BEFORE}\n\n${BLOCK}`);
    assert.equal(place(""), BLOCK);
});

test("saving again replaces the old list, with or without a heading", () => {
    const once = place(`${BEFORE}\n\n${AFTER}`);
    assert.equal(place(once), once);
    const old = `${BEFORE}\n\n0:00 – Old intro\n4:40 – Old topic\n\n9:00 – Another\n\n${AFTER}`;
    assert.equal(place(old), once);
    assert.equal(currentTimestamps(once), LIST);
    assert.equal(currentTimestamps(BEFORE), "");
});

test("lists that break YouTube's rules are refused", () => {
    const bad = (text, pattern) => assert.throws(() => parseChapters(text, 4300), pattern);
    bad("00:00 - A\n01:00 - B", /at least three/);
    bad("00:05 - A\n01:00 - B\n02:00 - C", /00:00/);
    bad("00:00 - A\n01:00 - B\n01:05 - C", /10 seconds/);
    bad("00:00 - A\n01:00 - B\n1:30:00 - C", /past the end/);
    bad("00:00 - A\nno time\n02:00 - C", /no time/);
    bad("00:00 - A\n01:00 - <b>\n02:00 - C", /< or >/);
    assert.throws(() => place("x".repeat(4990)), /too long/);
    assert.equal(formatChapters(parseChapters(LIST, 4300)), LIST);
});

test("captions and copied transcripts both read", () => {
    const pad = (n) => String(n).padStart(2, "0");
    const times = Array.from({ length: 12 }, (_, i) => i * 10);
    const srt = times.map((s, i) => `${i + 1}\n00:${pad(Math.floor(s / 60))}:${pad(s % 60)},000 --> 00:09:00,000\nword ${s}\n`).join("\n");
    const copied = times.map((s) => `${Math.floor(s / 60)}:${pad(s % 60)}\nword ${s}`).join("\n");
    assert.equal(readTranscript(srt), readTranscript(copied));
    assert.match(readTranscript(srt), /^\[00:00\] word 0\n\[00:10\] word 10/);
    assert.throws(() => readTranscript("just words"), /no times/);
    assert.equal(durationSeconds("PT1H11M5S"), 4265);
});

test("Gemini's list is tidied to fit the rules, and its errors make sense", async (t) => {
    const timestamps = [
        { seconds: 300, title: " B  <x>" },
        { seconds: 2, title: "A" },
        { seconds: 305, title: "Too close" },
        { seconds: 9999, title: "Past the end" },
    ];
    assert.deepEqual(tidy(timestamps, 4300), [{ seconds: 0, title: "A" }, { seconds: 300, title: "B x" }]);

    let reply;
    t.mock.method(globalThis, "fetch", async () => reply);
    t.mock.method(console, "error", () => {});
    const answer = (finishReason) => Response.json({
        candidates: [{ finishReason, content: { parts: [{ text: JSON.stringify({ timestamps }) }] } }],
    });
    const write = () => writeTimestamps({ title: "", description: "", duration: 4300, transcript: "" });
    reply = answer("STOP");
    assert.equal((await write()).length, 2);
    reply = answer("MAX_TOKENS");
    await assert.rejects(write(), /didn't finish/);
    reply = Response.json({ error: { message: "Quota exceeded" } }, { status: 429 });
    await assert.rejects(write(), /free limit/);
    reply = Response.json({ error: { message: "API key not valid." } }, { status: 400 });
    await assert.rejects(write(), /GEMINI_API_KEY/);
});

test("recent uploads leave out Shorts, private videos and live shows", async () => {
    const item = (id, duration, live = "none", privacyStatus = "public") => ({
        id, contentDetails: { duration }, status: { privacyStatus },
        snippet: { title: id, publishedAt: "2026-12-31T00:00:00Z", liveBroadcastContent: live },
    });
    const items = [item("show", "PT1H"), item("short", "PT50S"), item("on-now", "P0D", "live"), item("private", "PT1H", "none", "private")];
    const get = async (url) => ({
        data: { items: url.endsWith("playlistItems") ? items.map(({ id }) => ({ contentDetails: { videoId: id } })) : items },
    });
    const videos = await fetchRecentUploads({ key: "k", channelId: "UCabc", get });
    assert.deepEqual(videos.map((video) => video.videoId), ["show"]);
});

test("a save sends back every field YouTube would otherwise blank", async (t) => {
    const fetchMock = t.mock.method(globalThis, "fetch", async () => Response.json({}));
    const snippet = { title: "T", categoryId: "17", tags: ["a"], channelId: "UC", thumbnails: {} };
    await saveDescription("token", { id: "abc", snippet }, "new");
    const [url, options] = fetchMock.mock.calls[0].arguments;
    assert.match(url, /videos\?part=snippet$/);
    assert.equal(options.method, "PUT");
    assert.deepEqual(JSON.parse(options.body), {
        id: "abc", snippet: { title: "T", categoryId: "17", tags: ["a"], description: "new" },
    });
});

test("a sign-in only counts once, from our own start, for our own channel", async (t) => {
    const data = new Map();
    const store = {
        get: async (key) => data.get(key) ?? null,
        setJSON: async (key, value) => void data.set(key, value),
        delete: async (key) => void data.delete(key),
    };
    process.env.YOUTUBE_CHANNEL_ID = "UCours";
    let channel = "UCother";
    t.mock.method(globalThis, "fetch", async (url) =>
        String(url).includes("token")
            ? Response.json({ access_token: "a", refresh_token: "r" })
            : Response.json({ items: [{ id: channel }] }));
    const begin = async () => new URL(await startSignIn(store, "https://x.test")).searchParams.get("state");
    const finish = (state) => finishSignIn(store, { origin: "https://x.test", code: "c", state });

    await begin();
    assert.equal(await finish("guess"), "expired");
    assert.equal(await finish(await begin()), "wrong-channel");
    assert.equal(data.has("connection"), false);
    channel = "UCours";
    const state = await begin();
    assert.equal(await finish(state), "connected");
    assert.equal(await finish(state), "expired");
    assert.deepEqual(data.get("connection"), { refreshToken: "r" });
});
