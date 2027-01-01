// Everything that comes from Josh's workbook: the Draft Time Machine and the Big Board.
//
// GET                                public: the published Time Machine data
// GET ?page=board                    public: the Big Board, or 404 while it's hidden
// POST { action: "check" }           admin: read Josh's file, validate it and list what would change
// POST { action: "publish", version } admin: put the version that was just checked live
//
// POST { action: "board" }           admin: the Big Board, and whether visitors can see it
// POST { action: "show-board" }      admin: let visitors see the Big Board
// POST { action: "hide-board" }      admin: hide it again
//
// Publishing never makes the Big Board public. "live" is the public Time Machine
// data, "board-held" is the same file with the board's details, and
// "board-status" says whether visitors can see the board.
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
    toBoard,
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
    const held = await store.get("board-held", { type: "json" });
    await store.setJSON("checked", { version, fileName, data });

    return {
        version,
        fileName,
        checks,
        prospects: data.prospects.length,
        pastPlayers: data.benchmark.length,
        live: live && { fileName: live.fileName, publishedAt: live.publishedAt },
        upToDate: live?.version === version,
        changes: live ? describeChanges(held?.data ?? live.data, data) : null,
    };
}

async function publish(store, version) {
    const checked = await store.get("checked", { type: "json" });
    if (!checked || checked.version !== version) {
        return json({ error: "The file was checked again since then. Press Refresh and review it once more." }, 409);
    }
    const publishedAt = new Date().toISOString();
    await store.setJSON("board-held", { ...checked, publishedAt });
    await store.setJSON("live", { ...checked, data: withoutBoard(checked.data), publishedAt });
    return json({ fileName: checked.fileName, publishedAt });
}

// For copies published when the board still went live with the Time Machine.
async function withholdBoard(store, live) {
    await store.setJSON("board-held", live);
    const withheld = { ...live, data: withoutBoard(live.data) };
    await store.setJSON("live", withheld);
    return withheld;
}

async function readBoard(store) {
    const held = await store.get("board-held", { type: "json" });
    const status = await store.get("board-status", { type: "json" });
    return {
        isPublic: status?.isPublic === true,
        prospects: hasBoard(held?.data) ? toBoard(held.data) : [],
        publishedAt: held?.publishedAt,
    };
}

async function setBoardPublic(store, isPublic) {
    const { prospects } = await readBoard(store);
    if (isPublic && prospects.length === 0) {
        return json({ error: "Publish Josh's file first, so there's a board to show." }, 409);
    }
    await store.setJSON("board-status", { isPublic, changedAt: new Date().toISOString() });
    return json({ isPublic });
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

            if (new URL(request.url).searchParams.get("page") === "board") {
                const { isPublic, prospects, publishedAt } = await readBoard(store);
                if (!isPublic) return json({ error: "Nothing published yet." }, 404);
                // Not cached, so hiding the board takes effect at once.
                return json({ prospects, publishedAt });
            }
            if (!live) return json({ error: "Nothing published yet." }, 404);
            return json({ ...live.data, publishedAt: live.publishedAt }, 200, PUBLIC_CACHE);
        }
        if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
        if (!(await isAdmin(request))) return json({ error: "Please log in again." }, 401);

        const { action, version } = await request.json().catch(() => ({}));
        if (action === "check") return json(await check(store));
        if (action === "publish") return await publish(store, version);
        if (action === "board") return json(await readBoard(store));
        if (action === "show-board") return await setBoardPublic(store, true);
        if (action === "hide-board") return await setBoardPublic(store, false);
        return json({ error: "Unknown action." }, 400);
    } catch (error) {
        if (error instanceof WorkbookError) return json({ error: error.message }, 422);
        console.error(error);
        return json({ error: "Something went wrong on the site's side. Try again in a minute." }, 500);
    }
}
