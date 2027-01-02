// Episode rules shared by the React pages and the Netlify code that writes the
// same pages as plain HTML for search engines (netlify/edge-functions). Keep
// this file free of React, browser and Node APIs so both can import it.

export const SITE_URL = "https://the305gridiron.com";
export const PAGE_SIZE = 12;

export const HOME_TITLE = "The 305 Gridiron - Miami Dolphins Fan Show";
export const HOME_DESCRIPTION =
    "Live Miami Dolphins talk from two lifelong fans. Watch every episode of The 305 Gridiron: game reactions, previews, draft coverage and more.";

const VIDEO_ID_LENGTH = 11;

export const slugify = (text) =>
    text
        .normalize("NFKD")
        .replace(/[\u0300-\u036f'’]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 80)
        .replace(/-+$/, "");

// The draft simulator's card, on the homepage and Mock Drafts
export const SIMULATOR = {
    path: "/simulator",
    name: "Mock Draft Simulator",
    text: "Make Miami's 2027 picks and get a grade on every one.",
};

// The draft tools beside the latest video on the homepage.
export const HOME_TOOLS = [
    SIMULATOR,
    {
        path: "/time-machine",
        name: "Draft Time Machine",
        text: "See where a 2027 prospect would have gone in any of the last ten drafts.",
    },
];

// The YouTube ID at the end is what finds the episode, so links keep working
// when a title is edited on YouTube.
export const episodePath = ({ title, videoId }) => {
    const slug = slugify(title);
    return `/episodes/${slug ? `${slug}-` : ""}${videoId}`;
};

export const videoIdFromPath = (pathname) =>
    pathname.replace(/\/+$/, "").split("/").pop().slice(-VIDEO_ID_LENGTH);

export const homePath = (page) => (page > 1 ? `/?page=${page}` : "/");

export const parsePage = (value) => {
    const page = Number(value ?? 1);
    return Number.isInteger(page) && page > 0 ? page : 1;
};

// YouTube titles split their parts with bars; the site shows bullets. The
// no-break space keeps a bullet from starting a line.
export const displayTitle = ({ title }) =>
    title.trim().replace(/\s*\|\s*/g, "\u00a0\u2022 ");

// For big headlines: also keeps the last word from sitting alone on a line.
export const headlineTitle = (episode) =>
    displayTitle(episode).replace(/\s+(\S+)$/, "\u00a0$1");

// Everything after the megaphone is the same sign-up blurb on every video.
export const episodeSummary = (episode) =>
    (episode?.description ?? "").split("📢")[0].trim();

export const metaDescription = (episode) => {
    const text = episodeSummary(episode).replace(/\s+/g, " ") || episode.title;
    return text.length <= 160
        ? text
        : `${text.slice(0, 157).replace(/\s+\S*$/, "")}...`;
};

export const homeTitle = (page) =>
    page > 1 ? `All Episodes, Page ${page} - The 305 Gridiron` : HOME_TITLE;

export const episodeTitle = (episode) => `${episode.title} - The 305 Gridiron`;

export const formatEpisodeDate = (isoDate) =>
    isoDate
        ? new Date(isoDate).toLocaleDateString("en-US", {
              dateStyle: "long",
              timeZone: "America/New_York",
          })
        : "";

// Page 1 leads with the live show (or the newest episode) and lists the rest;
// later pages are the list alone.
export const getHomeView = ({ liveStream, videos }, requestedPage) => {
    const hero = liveStream ?? videos[0] ?? null;
    const list = liveStream ? videos : videos.slice(1);
    const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    const page = Math.min(requestedPage, totalPages);

    return {
        page,
        totalPages,
        hero: page === 1 ? hero : null,
        videos: list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    };
};

export const getEpisodeView = (data, videoId) => {
    const all = listEpisodes(data);
    const index = all.findIndex((video) => video.videoId === videoId);
    if (index === -1) return null;

    // The next three older episodes, or the closest newer ones near the end.
    const others = all.filter((_, i) => i !== index);
    const start = Math.max(0, Math.min(index, others.length - 3));
    return { episode: all[index], more: others.slice(start, start + 3) };
};

// Every episode, newest first, with a live show at the front.
export const listEpisodes = ({ liveStream, videos }) =>
    liveStream ? [liveStream, ...videos] : videos;
