import assert from "node:assert/strict";
import test from "node:test";
import {
    durationSeconds,
    formatChapters,
    hasTimestamps,
    parseChapters,
    readTranscript,
    toBlock,
} from "../netlify/lib/timestamps.js";
import { tidy, writeTimestamps } from "../netlify/lib/writeTimestamps.js";
import { fetchRecentUploads } from "../netlify/lib/youtube.js";

const LIST = "00:00 - Intro\n03:25 - The Bills\n1:08:35 - Predictions";

test("the copied block has the heading and the list", () => {
    const block = toBlock(parseChapters(LIST, 4300));
    assert.equal(block, `⏰ Time Stamps\n${LIST}`);
    assert.equal(hasTimestamps(`Hi\n\n${block}\n\n#NFL`), true);
    assert.equal(hasTimestamps("LIVE at\n7:30 PM ET"), false);
    assert.equal(toBlock(parseChapters(block)), block);
});

test("lists that break YouTube's rules are refused", () => {
    const bad = (text, pattern) => assert.throws(() => parseChapters(text, 4300), pattern);
    bad("00:00 - A\n01:00 - B", /at least three/);
    bad("00:05 - A\n01:00 - B\n02:00 - C", /00:00/);
    bad("00:00 - A\n01:00 - B\n01:05 - C", /10 seconds/);
    bad("00:00 - A\n01:00 - B\n1:30:00 - C", /past the end/);
    bad("00:00 - A\nno time\n02:00 - C", /no time/);
    bad("00:00 - A\n01:00 - <b>\n02:00 - C", /< or >/);
    assert.equal(formatChapters(parseChapters(LIST, 4300)), LIST);
});

test("a copied transcript reads, with words on the same line or the next", () => {
    const times = Array.from({ length: 12 }, (_, i) => i * 10);
    const time = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    const below = times.map((s) => `${time(s)}\nword ${s}`).join("\n");
    const beside = times.map((s) => `${time(s)} word ${s}`).join("\n");
    assert.equal(readTranscript(below), readTranscript(beside));
    assert.match(readTranscript(below), /^\[00:00\] word 0\n\[00:10\] word 10/);
    assert.throws(() => readTranscript("just words"), /no times/);
    assert.equal(durationSeconds("PT1H11M5S"), 4265);
});

test("Gemini's list is tidied to fit the rules, and its errors make sense", async (t) => {
    const timestamps = [
        { time: "0:05:00", title: " B  <x>" },
        { time: "0:00:02", title: "A" },
        { time: "05:05", title: "Too close" },
        { time: "2:46:39", title: "Past the end" },
        { time: "soon", title: "Not a time" },
    ];
    assert.deepEqual(tidy(timestamps, 4300), [{ seconds: 0, title: "A" }, { seconds: 300, title: "B x" }]);

    let reply;
    const gemini = t.mock.method(globalThis, "fetch", async () => reply);
    t.mock.method(console, "error", () => {});
    t.mock.method(console, "log", () => {});
    const answer = (finishReason) => Response.json({
        candidates: [{ finishReason, content: { parts: [{ text: JSON.stringify({ timestamps }) }] } }],
    });
    const show = { key: "k", videoId: "EQc88LXqanA", title: "", description: "", duration: 4300 };
    const partsSent = () => JSON.parse(gemini.mock.calls.at(-1).arguments[1].body).contents[0].parts;

    reply = answer("STOP");
    assert.equal((await writeTimestamps(show)).length, 2);
    assert.match(partsSent()[0].fileData.fileUri, /EQc88LXqanA$/);
    reply = answer("STOP");
    await writeTimestamps({ ...show, transcript: "[00:00] hi" });
    assert.match(partsSent()[0].text, /\[00:00\] hi/);

    reply = answer("MAX_TOKENS");
    await assert.rejects(writeTimestamps(show), /didn't finish.*MAX_TOKENS/);
    reply = Response.json({ error: { message: "Quota exceeded" } }, { status: 429 });
    await assert.rejects(writeTimestamps(show), /free limit.*429, Quota exceeded/);
    reply = Response.json({ error: { message: "API key not valid." } }, { status: 400 });
    await assert.rejects(writeTimestamps(show), /GEMINI_API_KEY/);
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
