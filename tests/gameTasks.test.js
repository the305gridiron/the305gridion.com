import test from "node:test";
import assert from "node:assert/strict";
import {
    episodesNear, findVideo, getWeek, groupByGame, isIncomplete, resultOf, videoUses,
} from "../src/admin/gameTasks.js";

const at = (iso) => new Date(iso).getTime();
const show = (videoId, publishedAt) => ({ videoId, title: videoId, publishedAt });

// Two Sundays, with the Wednesday and Monday shows around them (7:30 PM ET).
const episodes = [
    show("reaction-17", "2027-01-05T00:30:00Z"),
    show("preview--17", "2026-12-31T00:30:00Z"),
    show("reaction-16", "2026-12-29T00:30:00Z"),
    show("preview--16", "2026-12-24T00:30:00Z"),
];
const game = (week, extra = {}) => ({
    id: week,
    year: 2026,
    week,
    season_type: "REGULAR",
    is_bye_week: false,
    game_date: null,
    result: "",
    preview_video_url: "",
    reaction_video_url: "",
    ...extra,
});
const url = (id) => `https://www.youtube.com/watch?v=${id}`;
const week16 = (extra) =>
    game(16, {
        game_date: at("2026-12-27T18:00:00Z"),
        result: "LOSS",
        preview_video_url: url("preview--16"),
        reaction_video_url: url("reaction-16"),
        ...extra,
    });
const week17 = (extra) => game(17, { game_date: at("2027-01-03T18:00:00Z"), ...extra });
const titles = (tasks) => groupByGame(tasks).map((group) => group.title);

test("works out the result from the score", () => {
    assert.equal(resultOf(28, 25), "WIN");
    assert.equal(resultOf(20, 22), "LOSS");
    assert.equal(resultOf(20, 20), "TIE");
});

test("finds the Wednesday show before a game and the first show after it", () => {
    assert.equal(findVideo("preview", week17(), episodes).videoId, "preview--17");
    assert.equal(findVideo("reaction", week17(), episodes).videoId, "reaction-17");
    assert.equal(findVideo("reaction", week16(), episodes).videoId, "reaction-16");
    assert.equal(findVideo("preview", game(18), episodes), null);
});

test("asks for nothing when the last game is complete", () => {
    const now = at("2026-12-30T12:00:00Z");
    const { last, next, tasks } = getWeek([week17(), week16(), game(18)], episodes.slice(2), now);
    assert.equal(last.week, 16);
    assert.equal(next.week, 17);
    assert.deepEqual(tasks, []);
});

test("asks for a score once the game is over, not during it", () => {
    const games = [week16(), week17({ preview_video_url: url("preview--17") })];
    const during = getWeek(games, episodes.slice(1), at("2027-01-03T19:00:00Z"));
    assert.deepEqual(titles(during.tasks), []);
    const after = getWeek(games, episodes.slice(1), at("2027-01-03T22:00:00Z"));
    assert.deepEqual(titles(after.tasks), ["Week 17 needs a final score"]);
});

test("suggests missing videos and flags links that are wrong", () => {
    const now = at("2027-01-05T12:00:00Z");
    const missing = getWeek([week17({ result: "WIN" })], episodes, now).tasks;
    assert.deepEqual(
        missing.map((task) => [task.kind, task.suggestion.videoId]),
        [["reaction", "reaction-17"], ["preview", "preview--17"]],
    );

    const studio = week16({ reaction_video_url: "https://studio.youtube.com/video/reaction-16" });
    assert.deepEqual(titles(getWeek([studio], episodes, now).tasks), [
        "Week 16 needs a reaction link that opens for visitors",
    ]);
    const same = week16({ reaction_video_url: `${url("preview--16")}&t=22s` });
    const [task] = getWeek([same], episodes, now).tasks;
    assert.equal(task.need, "a reaction video that isn't the preview");
    assert.equal(task.suggestion.videoId, "reaction-16");
});

test("asks for a kickoff time only when that game is next", () => {
    const games = [week16(), week17({ preview_video_url: url("preview--17") }), game(18)];
    assert.deepEqual(titles(getWeek(games, [], at("2027-01-01T00:00:00Z")).tasks), []);
    games[1].result = "LOSS";
    games[1].reaction_video_url = url("reaction-17");
    assert.deepEqual(titles(getWeek(games, [], at("2027-01-05T12:00:00Z")).tasks), [
        "Week 18 needs a kickoff time",
    ]);
});

test("offers the shows around a game, newest first", () => {
    const old = show("old-old-old", "2026-09-10T00:30:00Z");
    assert.deepEqual(
        episodesNear(week17(), [old, ...episodes]).map((e) => e.videoId),
        ["reaction-17", "preview--17", "reaction-16", "preview--16"],
    );
});

test("groups what one game needs, with the videos found for it", () => {
    const now = at("2027-01-05T12:00:00Z");
    const [group, ...rest] = groupByGame(getWeek([week17()], episodes, now).tasks);
    assert.equal(
        group.title,
        "Week 17 needs a final score, a reaction video, and a preview video",
    );
    assert.equal(group.suggestions.reaction.videoId, "reaction-17");
    assert.equal(group.suggestions.preview.videoId, "preview--17");
    assert.deepEqual(rest, []);
});

test("counts any blank as missing, even before the game is played", () => {
    assert.equal(isIncomplete(week16()), false);
    for (const blank of ["game_date", "result", "preview_video_url", "reaction_video_url"]) {
        assert.equal(isIncomplete(week16({ [blank]: "" })), true, blank);
    }
    assert.equal(isIncomplete(week17({ preview_video_url: url("preview--17") })), true);
});

test("names what each video is used for", () => {
    assert.deepEqual([...videoUses([week16(), game(18)])], [
        ["preview--16", "Week 16 preview"],
        ["reaction-16", "Week 16 reaction"],
    ]);
});
