// Where Google sends the channel's owner after they sign in. See lib/youtubeAccount.js.
import { getStore } from "@netlify/blobs";
import { finishSignIn } from "../lib/youtubeAccount.js";

export default async function handler(request) {
    const url = new URL(request.url);
    const store = getStore({ name: "youtube-account", consistency: "strong" });
    const result = await finishSignIn(store, {
        origin: url.origin,
        code: url.searchParams.get("code"),
        state: url.searchParams.get("state"),
    }).catch((error) => {
        console.error(error);
        return "failed";
    });
    return new Response(null, {
        status: 302,
        headers: { Location: `/admin/timestamps?youtube=${result}`, "Cache-Control": "no-store" },
    });
}
