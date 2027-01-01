// The Big Board must only go public when someone chooses to show it.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { beforeEach, test } from "node:test";

const saved = new Map();
globalThis.testStore = {
    get: async (key) => structuredClone(saved.get(key) ?? null),
    setJSON: async (key, value) => void saved.set(key, structuredClone(value)),
};
registerHooks({
    resolve: (specifier, context, next) =>
        specifier === "@netlify/blobs"
            ? {
                  url: "data:text/javascript,export const getStore = () => globalThis.testStore;",
                  shortCircuit: true,
              }
            : next(specifier, context),
});
globalThis.fetch = async () => new Response("{}"); // every login is accepted
const { default: handler } = await import("../netlify/functions/time-machine.js");

const url = "https://site.test/time-machine";
const get = (query = "") => handler(new Request(url + query), {});
const post = (body, headers = { authorization: "Bearer x" }) =>
    handler(new Request(url, { method: "POST", headers, body: JSON.stringify(body) }), {});

const data = {
    prospects: [{ id: "a", rank: 1, name: "A", grade: 90, projection: "Top 5", profile: "Secret" }],
    benchmark: [],
};

beforeEach(() => {
    saved.clear();
    saved.set("checked", { version: "v1", fileName: "f.xlsx", data });
});

test("publishing the file leaves the board hidden", async () => {
    assert.equal((await post({ action: "publish", version: "v1" })).status, 200);
    assert.equal((await get("?page=board")).status, 404);
    assert.doesNotMatch(await (await get()).text(), /Secret|Top 5/);
});

test("a board that went live with an older version is withheld", async () => {
    saved.set("live", { version: "v1", data });
    assert.equal((await get("?page=board")).status, 404);
    assert.doesNotMatch(JSON.stringify(saved.get("live")), /Secret/);
    assert.equal((await (await post({ action: "board" })).json()).prospects.length, 1);
});

test("showing and hiding the board are their own steps, for admins only", async () => {
    await post({ action: "publish", version: "v1" });
    assert.equal((await post({ action: "board" }, {})).status, 401);
    assert.equal((await post({ action: "show-board" }, {})).status, 401);
    assert.equal((await get("?page=board")).status, 404);

    await post({ action: "show-board" });
    assert.equal((await (await get("?page=board")).json()).prospects[0].profile, "Secret");
    await post({ action: "hide-board" });
    assert.equal((await get("?page=board")).status, 404);
});

test("there must be a board before it can be shown", async () => {
    assert.equal((await post({ action: "show-board" })).status, 409);
});
