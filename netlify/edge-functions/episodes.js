// Puts the episodes into the HTML itself, so search engines don't have to run
// the app to find them, and serves /sitemap.xml.
import {
    buildPage,
    buildSitemap,
    fillShell,
} from "../lib/episodeHtml.js";

async function loadEpisodes(url) {
    const response = await fetch(
        new URL("/.netlify/functions/youtube", url.origin),
    );
    if (!response.ok) return null;
    const data = await response.json();
    return data?.videos?.length ? data : null;
}

export default async function handler(request, context) {
    const url = new URL(request.url);

    if (url.pathname === "/sitemap.xml") {
        const data = await loadEpisodes(url).catch(() => null);
        return data
            ? new Response(buildSitemap(data), {
                  headers: { "Content-Type": "application/xml; charset=utf-8" },
              })
            : new Response("Sitemap unavailable", { status: 503 });
    }

    const [shellResponse, data] = await Promise.all([
        context.next(),
        loadEpisodes(url).catch(() => null),
    ]);
    const isPage = shellResponse.headers
        .get("content-type")
        ?.includes("text/html");
    // Without episode data, send the normal app and let it sort itself out.
    if (!data || !isPage || !shellResponse.ok) return shellResponse;

    const page = buildPage(url, data);
    if (page.redirect) {
        return Response.redirect(new URL(page.redirect, url.origin), 301);
    }

    const shell = await shellResponse.text();
    const headers = new Headers(shellResponse.headers);
    headers.delete("content-length");
    headers.delete("etag");

    return new Response(
        page.status === 200 ? fillShell(shell, page) : shell,
        { status: page.status, headers },
    );
}

export const config = {
    path: ["/", "/episodes/*", "/sitemap.xml"],
    onError: "bypass",
};
