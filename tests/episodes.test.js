import assert from "node:assert/strict";
import { test } from "node:test";
import { fetchAllVideos } from "../netlify/lib/youtube.js";
import {
    buildPage,
    buildSitemap,
    fillShell,
} from "../netlify/lib/episodeHtml.js";
import {
    PAGE_SIZE,
    displayTitle,
    episodePath,
    getEpisodeView,
    getHomeView,
    headlineTitle,
} from "../src/utils/episodes.js";

const video = (n, title = `Show ${n} | Recap`) => ({
    videoId: `id-_${String(n).padStart(7, "0")}`,
    title,
    description: `About show ${n}\n\n📢 Join us`,
    thumbnail: "https://i.ytimg.com/x.jpg",
    publishedAt: "2026-12-01T00:30:00Z",
});
const videos = Array.from({ length: 30 }, (_, i) => video(i));
const data = { liveStream: null, videos };
const url = (path) => new URL(path, "https://example.com");
const shell =
    '<head><title>x</title></head><body><div id="root"></div></body>';

test("every episode is listed exactly once across the pages", () => {
    const { hero, totalPages } = getHomeView(data, 1);
    const seen = [hero];
    for (let page = 1; page <= totalPages; page++) {
        seen.push(...getHomeView(data, page).videos);
    }
    assert.deepEqual(seen, videos);
    assert.equal(totalPages, Math.ceil(29 / PAGE_SIZE));
});

test("a live show leads page 1 and has its own page", () => {
    const live = { ...video(99), isLive: true };
    const withLive = { liveStream: live, videos };
    assert.equal(getHomeView(withLive, 1).hero, live);
    assert.equal(getHomeView(withLive, 1).videos[0], videos[0]);
    assert.equal(getEpisodeView(withLive, live.videoId).episode, live);
});

test("more episodes never includes the one being watched", () => {
    for (const { videoId } of videos) {
        const { more } = getEpisodeView(data, videoId);
        assert.equal(more.length, 3);
        assert.ok(more.every((v) => v.videoId !== videoId));
    }
});

test("an old title in the link redirects to the current one", () => {
    const page = buildPage(url(`/episodes/old-name-${videos[4].videoId}`), data);
    assert.equal(page.redirect, episodePath(videos[4]));
});

test("unknown episodes and pages past the end are 404s", () => {
    assert.equal(buildPage(url("/episodes/nope"), data).status, 404);
    assert.equal(buildPage(url("/?page=99"), data).status, 404);
});

test("titles can't break out of the HTML", () => {
    const title = `</script><script>alert(1)</script> $& "x"`;
    const nasty = { liveStream: null, videos: [video(1, title), video(2)] };
    for (const path of ["/", episodePath(nasty.videos[0])]) {
        const html = fillShell(shell, buildPage(url(path), nasty));
        assert.ok(!html.includes("<script>alert"));
        assert.ok(html.includes("$&amp;"));
    }
});

test("the sitemap lists every episode", () => {
    const xml = buildSitemap(data);
    videos.forEach((v) => assert.ok(xml.includes(`${episodePath(v)}</loc>`)));
});

test("reads every playlist page, skipping non-public videos", async () => {
    const item = (id, date, privacyStatus = "public") => ({
        snippet: { title: id, resourceId: { videoId: id }, publishedAt: date },
        contentDetails: { videoPublishedAt: date },
        status: { privacyStatus },
    });
    const pages = {
        first: {
            items: [item("old", "2025-01-01"), item("hid", "2026-01-01", "unlisted")],
            nextPageToken: "second",
        },
        second: { items: [item("new", "2026-06-01")] },
    };
    const aired = {
        items: [
            { id: "old", liveStreamingDetails: { actualStartTime: "2024-12-31" } },
            { id: "new" },
        ],
    };
    const get = async (address, { params }) => ({
        data: address.endsWith("/videos")
            ? aired
            : pages[params.pageToken ?? "first"],
    });
    const result = await fetchAllVideos({ key: "k", playlistId: "p", get });
    assert.deepEqual(result.map((v) => v.videoId), ["new", "old"]);
    assert.deepEqual(
        result.map((v) => v.publishedAt),
        ["2026-06-01", "2024-12-31"],
    );
});

test("every bar in a title becomes a bullet", () => {
    const title = "Bills vs. Dolphins | Week 17 |  Miami Is Close";
    const shown = "Bills vs. Dolphins\u00a0• Week 17\u00a0• Miami Is Close";
    assert.equal(displayTitle({ title }), shown);
    assert.equal(headlineTitle({ title }), shown.replace("Is Close", "Is\u00a0Close"));
    assert.equal(headlineTitle({ title: "One" }), "One");
});
