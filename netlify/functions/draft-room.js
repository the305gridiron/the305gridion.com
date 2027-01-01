// Mock drafts and draft results, entered by hand in the admin.
//
// GET ?year=2027                            public: the picks and the published mocks
// POST { action: "load", year }             admin: the same, plus unpublished mocks
// POST { action: "results", year, picks }   admin: save the draft results
// POST { action: "mock", year, mock }       admin: save one mock, published or not
// POST { action: "delete", year, version }  admin: delete one mock
//
// Saves send the `savedAt` they started from, so two people can't silently
// overwrite each other.
import { getStore } from "@netlify/blobs";
import {
    DRAFT_ROOM_YEARS,
    DraftRoomError,
    cleanMock,
    cleanPicks,
    publicView,
    startingPicks,
} from "../lib/draftRoom.js";
import { PUBLIC_CACHE, isAdmin, json } from "../lib/http.js";

const resultsKey = (year) => `${year}/results`;
const mockKey = (year, version) => `${year}/mocks/${version}`;
const read = (store, key) => store.get(key, { type: "json" });

async function load(store, year) {
    const [results, { blobs }] = await Promise.all([
        read(store, resultsKey(year)),
        store.list({ prefix: `${year}/mocks/` }),
    ]);
    const mocks = await Promise.all(blobs.map(({ key }) => read(store, key)));
    return {
        year,
        results: results ?? { picks: startingPicks(year), savedAt: null },
        mocks: mocks.filter(Boolean).sort((a, b) => a.version - b.version),
    };
}

async function save(store, key, data, savedAt) {
    const current = await read(store, key);
    if ((current?.savedAt ?? null) !== (savedAt ?? null)) {
        throw new DraftRoomError(
            "Someone else saved this since you opened it. Copy anything you need, then reload the page.",
        );
    }
    const saved = { ...data, savedAt: new Date().toISOString() };
    await store.setJSON(key, saved);
    return saved;
}

export default async function handler(request, context) {
    // Deploy previews get their own copy, so testing one never changes the live site.
    const store = getStore({
        name: `draft-room-${context.deploy?.context ?? "dev"}`,
        consistency: "strong",
    });

    try {
        const isGet = request.method === "GET";
        if (!isGet && request.method !== "POST") return json({ error: "Method not allowed." }, 405);
        if (!isGet && !(await isAdmin(request))) return json({ error: "Please log in again." }, 401);

        const body = isGet
            ? { year: new URL(request.url).searchParams.get("year") }
            : await request.json().catch(() => ({}));
        const year = Number(body.year);
        if (!DRAFT_ROOM_YEARS.includes(year)) return json({ error: "Unknown draft year." }, 400);

        if (isGet) return json(publicView(await load(store, year)), 200, PUBLIC_CACHE);
        if (body.action === "load") return json(await load(store, year));
        if (body.action === "results") {
            const picks = cleanPicks(body.picks);
            return json(await save(store, resultsKey(year), { picks }, body.savedAt));
        }
        if (body.action === "mock") {
            const mock = cleanMock(body.mock);
            return json(await save(store, mockKey(year, mock.version), mock, body.savedAt));
        }
        if (body.action === "delete") {
            const version = Number(body.version);
            if (!Number.isInteger(version)) return json({ error: "Unknown mock." }, 400);
            await store.delete(mockKey(year, version));
            return json({ deleted: version });
        }
        return json({ error: "Unknown action." }, 400);
    } catch (error) {
        if (error instanceof DraftRoomError) return json({ error: error.message }, 422);
        console.error(error);
        return json({ error: "Something went wrong on the site's side. Try again in a minute." }, 500);
    }
}
