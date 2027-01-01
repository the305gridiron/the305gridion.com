// Talks to the function that reads Josh's workbook. Uses the same admin
// login as the Xano writes; the function checks the token with Xano.
import { AUTH_EXPIRED_EVENT, clearToken, getToken } from "./auth";

async function post(body) {
    const response = await fetch("/.netlify/functions/time-machine", {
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
    if (!response.ok || !result) {
        throw new Error(result?.error ?? `The refresh failed (${response.status}). Try again in a minute.`);
    }
    return result;
}

export const checkWorkbook = () => post({ action: "check" });
export const publishWorkbook = (version) => post({ action: "publish", version });
