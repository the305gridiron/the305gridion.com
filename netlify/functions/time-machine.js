// Draft Time Machine data.
//
// GET                                public: the published data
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
} from "../lib/timeMachineWorkbook.js";

const AUTH_ME_URL = "https://x8ki-letl-twmt.n7.xano.io/api:MguiAuHX/auth/me";

const json = (body, status = 200, headers = {}) =>
    Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

async function isAdmin(request) {
    const authorization = request.headers.get("authorization");
    if (!authorization?.startsWith("Bearer ")) return false;
    const response = await fetch(AUTH_ME_URL, {
        headers: { Authorization: authorization },
        signal: AbortSignal.timeout(5000),
    });
    if (response.ok) return true;
    if ([401, 403].includes(response.status)) return false;
    throw new Error(`Xano auth check failed (${response.status})`);
}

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
    await store.setJSON("live", { ...checked, publishedAt });
    return json({ fileName: checked.fileName, publishedAt });
}

export default async function handler(request, context) {
    // Deploy previews get their own copy, so testing one never changes the live site.
    const store = getStore({
        name: `time-machine-${context.deploy?.context ?? "dev"}`,
        consistency: "strong",
    });

    try {
        if (request.method === "GET") {
            const live = await store.get("live", { type: "json" });
            if (!live) return json({ error: "Nothing published yet." }, 404);
            return json({ ...live.data, publishedAt: live.publishedAt }, 200, {
                "Cache-Control": "public, max-age=0, must-revalidate",
                "Netlify-CDN-Cache-Control": "public, max-age=60",
            });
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
