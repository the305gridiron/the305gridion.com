// Plain-HTML versions of the homepage and episode pages. Search engines and
// link previews read these; in a browser React replaces them once it loads.
import {
    SITE_URL,
    HOME_DESCRIPTION,
    episodePath,
    episodeSummary,
    episodeTitle,
    formatEpisodeDate,
    getEpisodeView,
    getHomeView,
    HOME_TOOLS,
    homePath,
    homeTitle,
    metaDescription,
    parsePage,
    videoIdFromPath,
} from "../../src/utils/episodes.js";

export const escapeHtml = (text = "") =>
    String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

// "<" is the only character that can end a script tag early.
const jsonForScript = (data) => JSON.stringify(data).replace(/</g, "\\u003c");

// Roughly the React layout, so nothing jumps when it takes over.
const STYLE = `<style>
.pre-bar{height:67px;background:var(--color-dolphins-teal)}
[data-theme="dark"] .pre-bar,[data-theme="dark"] .pre-hero{background:hsl(207,95%,11%)}
.pre-hero{background:var(--color-soft-black);color:#fff;padding:3rem 0}
.pre-hero a{color:#fff}.pre-hero .container{display:grid;gap:2rem}
.pre-grid{display:grid;gap:1.5rem;padding:3rem 0;grid-template-columns:repeat(auto-fill,minmax(min(320px,100%),1fr))}
.pre-card{background:var(--surface-color);border-radius:var(--radius-default);padding:1.5rem}
.pre-card a{color:var(--text-strong-color)}.pre-card p{color:var(--text-soft-color);font-size:.9rem;margin:0}
.pre-card p{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:5;overflow:hidden}
.pre-card img,.pre-hero img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover}
.pre-pages{display:flex;gap:1rem;justify-content:center;padding-bottom:2rem}
.pre-hero.pre-bento{padding:2.25rem 1rem 1rem}.pre-bento .container{gap:1rem;grid-template-columns:minmax(0,1fr)}
.pre-headline,.pre-video{grid-column:1/-1}.pre-headline p{font-size:.875rem;margin:0 0 .35rem}.pre-headline h2{font-size:1.75rem;line-height:1.05;margin:0}
.pre-video img{border-radius:var(--radius-large)}
.pre-tool{background:var(--color-dolphins-navy);border-radius:var(--radius-large);display:flex;flex-direction:column;justify-content:flex-end;min-height:8.75rem;padding:1rem}
.pre-tool h2{font-size:1.5rem;margin:0 0 .4rem}.pre-tool p{font-size:.9rem;margin:0}
@media(min-width:768px){.pre-hero.pre-bento{padding:3rem 2rem 2rem}.pre-bento .container{grid-template-columns:repeat(2,minmax(0,1fr))}.pre-headline h2{font-size:2.25rem}}
@media(min-width:992px){.pre-hero .container{grid-template-columns:3fr 2fr;align-items:center}.pre-bento .container{align-items:stretch;grid-template-columns:1.72fr 1fr;grid-template-rows:auto 1fr 1fr}.pre-video{grid-column:1;grid-row:2/4}.pre-bento .pre-tool{min-height:0}}
</style>`;

const image = ({ thumbnail, title }, attributes = "") =>
    thumbnail
        ? `<img src="${escapeHtml(thumbnail)}" alt="${escapeHtml(title)}" ${attributes}>`
        : "";

const link = (video) =>
    `<a href="${episodePath(video)}">${escapeHtml(video.title)}</a>`;

const grid = (videos) =>
    `<div class="container pre-grid">${videos
        .map(
            (video) =>
                `<article class="pre-card">${image(video, 'loading="lazy"')}<h3>${link(video)}</h3><p>${escapeHtml(episodeSummary(video))}</p></article>`,
        )
        .join("")}</div>`;

const hero = (video, heading) =>
    `<section class="pre-hero"><div class="container">${image(video)}<div>${heading}<p>${escapeHtml(formatEpisodeDate(video.publishedAt))}</p><p>${escapeHtml(episodeSummary(video))}</p></div></div></section>`;

// The homepage's: the latest video, and a card for each draft tool.
const homeHero = (video) =>
    `<section class="pre-hero pre-bento"><div class="container"><header class="pre-headline"><p>Latest show ${formatEpisodeDate(video.publishedAt)}</p><h2>${link(video)}</h2></header><div class="pre-video">${image(video)}</div>${HOME_TOOLS.map(
        ({ path, name, text }) => `<a class="pre-tool" href="${path}"><h2>${name}</h2><p>${text}</p></a>`,
    ).join("")}</div></section>`;

const pageLinks = (current, total) =>
    total <= 1
        ? ""
        : `<nav class="pre-pages" aria-label="Pagination">${Array.from(
              { length: total },
              (_, i) => i + 1,
          )
              .map((page) =>
                  page === current
                      ? `<span aria-current="page">${page}</span>`
                      : `<a href="${homePath(page)}">${page}</a>`,
              )
              .join("")}</nav>`;

const meta = ({ title, description, path, image: picture, type }) =>
    [
        `<meta name="description" content="${escapeHtml(description)}">`,
        `<link rel="canonical" href="${SITE_URL}${path}">`,
        `<meta property="og:site_name" content="The 305 Gridiron">`,
        `<meta property="og:type" content="${type}">`,
        `<meta property="og:title" content="${escapeHtml(title)}">`,
        `<meta property="og:description" content="${escapeHtml(description)}">`,
        `<meta property="og:url" content="${SITE_URL}${path}">`,
        picture &&
            `<meta property="og:image" content="${escapeHtml(picture)}">`,
        `<meta name="twitter:card" content="summary_large_image">`,
    ]
        .filter(Boolean)
        .join("\n");

const videoSchema = (episode) => ({
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: episode.title,
    description: episodeSummary(episode) || episode.title,
    thumbnailUrl: episode.thumbnail ? [episode.thumbnail] : undefined,
    uploadDate: episode.publishedAt,
    url: `${SITE_URL}${episodePath(episode)}`,
    embedUrl: `https://www.youtube.com/embed/${episode.videoId}`,
    publisher: {
        "@type": "Organization",
        name: "The 305 Gridiron",
        url: SITE_URL,
    },
});

// What a URL should show: { redirect }, { status: 404 }, or a page's parts.
export function buildPage(url, data) {
    if (url.pathname.startsWith("/episodes")) {
        const view = getEpisodeView(data, videoIdFromPath(url.pathname));
        if (!view) return { status: 404 };

        const { episode, more } = view;
        const path = episodePath(episode);
        if (url.pathname !== path) return { redirect: path };

        const title = episodeTitle(episode);
        return {
            status: 200,
            title,
            head: `${meta({
                title,
                description: metaDescription(episode),
                path,
                image: episode.thumbnail,
                type: "video.other",
            })}\n<script type="application/ld+json">${jsonForScript(videoSchema(episode))}</script>`,
            body: `${hero(episode, `<h1>${escapeHtml(episode.title)}</h1>`)}${grid(more)}`,
            view,
        };
    }

    const requested = parsePage(url.searchParams.get("page"));
    const view = getHomeView(data, requested);
    if (requested > view.totalPages) return { status: 404 };

    const title = homeTitle(view.page);
    return {
        status: 200,
        title,
        head: meta({
            title,
            description: HOME_DESCRIPTION,
            path: homePath(view.page),
            image: (view.hero ?? view.videos[0])?.thumbnail,
            type: "website",
        }),
        body: `${view.hero ? homeHero(view.hero) : `<section class="pre-hero"><h1 style="text-align:center">All Episodes</h1></section>`}${grid(view.videos)}${pageLinks(view.page, view.totalPages)}`,
        view,
    };
}

// Replacements are functions so "$" in a title isn't read as a pattern.
export const fillShell = (shell, { title, head, body, view }) =>
    shell
        .replace(
            /<title>.*?<\/title>/s,
            () => `<title>${escapeHtml(title)}</title>\n${head}\n${STYLE}`,
        )
        .replace(
            '<div id="root"></div>',
            () =>
                `<div id="root"><div class="pre-bar"></div>${body}</div>\n<script type="application/json" id="initial-view">${jsonForScript(view)}</script>`,
        );

const MAIN_PAGES = [
    "/schedule",
    "/prospects",
    "/mocks",
    "/simulator",
    "/drafts",
    "/time-machine",
];

export function buildSitemap(data) {
    const { totalPages } = getHomeView(data, 1);
    const listPages = Array.from({ length: totalPages }, (_, i) =>
        homePath(i + 1),
    );
    const videos = data.liveStream
        ? [data.liveStream, ...data.videos]
        : data.videos;

    const pages = [...listPages, ...MAIN_PAGES].map(
        (path) => `<url><loc>${SITE_URL}${path}</loc></url>`,
    );
    const episodes = videos.map(
        (video) =>
            `<url><loc>${SITE_URL}${episodePath(video)}</loc>${
                video.thumbnail
                    ? `<video:video><video:thumbnail_loc>${escapeHtml(video.thumbnail)}</video:thumbnail_loc><video:title>${escapeHtml(video.title)}</video:title><video:description>${escapeHtml((episodeSummary(video) || video.title).slice(0, 2000))}</video:description><video:player_loc>https://www.youtube.com/embed/${video.videoId}</video:player_loc><video:publication_date>${video.publishedAt}</video:publication_date></video:video>`
                    : ""
            }</url>`,
    );

    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">\n${[...pages, ...episodes].join("\n")}\n</urlset>\n`;
}
