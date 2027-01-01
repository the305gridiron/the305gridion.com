// Everything that comes from Josh's workbook: the Draft Time Machine and the Big Board.
//
// GET                                public: the published Time Machine data
// GET ?page=board                    public: nothing until the Big Board is released
// POST { action: "check" }           admin: read Josh's file, validate it and list what would change
// POST { action: "publish", version } admin: put the version that was just checked live
//
// The workbook stays in Google Drive and is only ever read. DRAFT_FILE is its
// Drive link or file ID, kept in Netlify's environment variables because this
// repository is public.
import { createHash } from "node:crypto";
import { getStore } from "@netlify/blobs";
import readWorkbook from "read-excel-file/node";
import {
    WorkbookError,
    buildTimeMachineData,
    describeChanges,
    hasBoard,
    withoutBoard,
} from "../lib/timeMachineWorkbook.js";
import { PUBLIC_CACHE, isAdmin, json } from "../lib/http.js";

function driveFileId() {
    const value = process.env.DRAFT_FILE?.trim() ?? "";
    return value.match(/\/d\/([\w-]+)/)?.[1] ?? value.match(/^[\w-]{20,}$/)?.[0] ?? null;
}

async function downloadWorkbook() {
    const id = driveFileId();
    if (!id) {
        throw new WorkbookError(
            "The site doesn't know which file to read yet. Set DRAFT_FILE in Netlify to the file's Google Drive link, then redeploy.",
        );
    }
    let response;
    try {
        response = await fetch(
            `https://drive.usercontent.google.com/download?id=${id}&export=download`,
            { signal: AbortSignal.timeout(15000) },
        );
    } catch {
        throw new WorkbookError("Google Drive didn't respond. Try again in a minute.");
    }
    const file = Buffer.from(await response.arrayBuffer());
    // An .xlsx is a zip. Anything else is Google's sign-in or error page.
    if (!response.ok || file.subarray(0, 2).toString() !== "PK") {
        throw new WorkbookError(
            'Google Drive wouldn\'t hand over the file. Check that it still exists and is shared as "Anyone with the link".',
        );
    }
    const fileName =
        response.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "Draft workbook";
    return { file, fileName };
}

async function check(store) {
    const { file, fileName } = await downloadWorkbook();
    let sheets;
    try {
        sheets = await readWorkbook(file);
    } catch (error) {
        console.error(error);
        throw new WorkbookError("The file couldn't be opened as an Excel workbook.");
    }

    const { data, checks } = buildTimeMachineData(sheets);
    const version = createHash("sha256").update(JSON.stringify(data)).digest("hex");
    const live = await store.get("live", { type: "json" });
    await store.setJSON("checked", { version, fileName, data });

    return {
        version,
        fileName,
        checks,
        prospects: data.prospects.length,
        pastPlayers: data.benchmark.length,
        live: live && { fileName: live.fileName, publishedAt: live.publishedAt },
        upToDate: live?.version === version,
        changes: live ? describeChanges(live.data, data) : null,
    };
}

async function publish(store, version) {
    const checked = await store.get("checked", { type: "json" });
    if (!checked || checked.version !== version) {
        return json({ error: "The file was checked again since then. Press Refresh and review it once more." }, 409);
    }
    const publishedAt = new Date().toISOString();
    await store.setJSON("live", { ...checked, data: withoutBoard(checked.data), publishedAt });
    return json({ fileName: checked.fileName, publishedAt });
}

// Publishing used to put the Big Board live along with the Time Machine. This
// takes the board out of what is public and keeps it under its own key.
async function withholdBoard(store, live) {
    await store.setJSON("board-held", live);
    const withheld = { ...live, data: withoutBoard(live.data) };
    await store.setJSON("live", withheld);
    return withheld;
}

export default async function handler(request, context) {
    // Deploy previews get their own copy, so testing one never changes the live site.
    const store = getStore({
        name: `time-machine-${context.deploy?.context ?? "dev"}`,
        consistency: "strong",
    });

    try {
        if (request.method === "GET") {
            let live = await store.get("live", { type: "json" });
            if (hasBoard(live?.data)) live = await withholdBoard(store, live);

            // The Big Board isn't public until someone releases it on purpose.
            const isBoard = new URL(request.url).searchParams.get("page") === "board";
            if (isBoard || !live) return json({ error: "Nothing published yet." }, 404);
            return json({ ...live.data, publishedAt: live.publishedAt }, 200, PUBLIC_CACHE);
        }
        if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
        if (!(await isAdmin(request))) return json({ error: "Please log in again." }, 401);

        const { action, version } = await request.json().catch(() => ({}));
        if (action === "check") return json(await check(store));
        if (action === "publish") return await publish(store, version);
        return json({ error: "Unknown action." }, 400);
    } catch (error) {
        if (error instanceof WorkbookError) return json({ error: error.message }, 422);
        console.error(error);
        return json({ error: "Something went wrong on the site's side. Try again in a minute." }, 500);
    }
}
