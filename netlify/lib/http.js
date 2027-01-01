// Shared by the functions behind the admin.
const AUTH_ME_URL = "https://x8ki-letl-twmt.n7.xano.io/api:MguiAuHX/auth/me";

export const json = (body, status = 200, headers = {}) =>
    Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

// Netlify keeps one shared copy for a minute.
export const PUBLIC_CACHE = {
    "Cache-Control": "public, max-age=0, must-revalidate",
    "Netlify-CDN-Cache-Control": "public, max-age=60",
};

export async function isAdmin(request) {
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
