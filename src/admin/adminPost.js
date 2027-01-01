// Posts to one of the site's own functions with the admin login, which the
// function checks with Xano. Takes a function's name, or an edge function's path.
import { AUTH_EXPIRED_EVENT, clearToken, getToken } from "./auth";

export async function adminPost(name, body) {
    const response = await fetch(name.startsWith("/") ? name : `/.netlify/functions/${name}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${getToken() ?? ""}`,
        },
        body: JSON.stringify(body),
    });

    if (response.status === 401) {
        clearToken();
        window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }

    const result = await response.json().catch(() => null);
    if (!response.ok || !result || result.error) {
        throw new Error(result?.error ?? `That didn't work (${response.status}). Try again in a minute.`);
    }
    return result;
}
