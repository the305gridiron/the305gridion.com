import assert from "node:assert/strict";
import { test } from "node:test";
import {
    MAX_AGE_SECONDS,
    getEpisodes,
    refreshEpisodes,
} from "../netlify/lib/episodeStore.js";

const list = (...ids) => ({ liveStream: null, videos: ids.map((videoId) => ({ videoId })) });
const fakeStore = (saved = null) => ({
    saved,
    async get() { return this.saved; },
    async setJSON(_, value) { this.saved = value; },
});
const failing = async () => { throw new Error("YouTube is down"); };
const old = () => Date.now() - (MAX_AGE_SECONDS + 1) * 1000;

test("visitors get the refreshed list without asking YouTube again", async () => {
    const store = fakeStore({ data: list("a"), savedAt: Date.now() });
    await refreshEpisodes(store, async () => list("b", "a"));
    assert.deepEqual(await getEpisodes(store, failing), list("b", "a"));
});

test("an old copy is replaced, or kept when YouTube fails", async () => {
    const store = fakeStore({ data: list("a"), savedAt: old() });
    assert.deepEqual(await getEpisodes(store, failing), list("a"));
    assert.deepEqual(await getEpisodes(store, async () => list("b")), list("b"));
});

test("a failed or empty refresh leaves the saved list alone", async () => {
    const store = fakeStore({ data: list("a"), savedAt: Date.now() });
    await assert.rejects(refreshEpisodes(store, failing));
    await assert.rejects(refreshEpisodes(store, async () => list()));
    assert.deepEqual(store.saved.data, list("a"));
});
