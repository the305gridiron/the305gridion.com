// Works out what the admin should ask for. No React in here, so
// the tests can run it.
import { getYouTubeVideoId } from "../pages/Schedule/scheduleConfig.js";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const GAME_LENGTH = 3.5 * HOUR;

const kickoffOf = (game) => Number(game.game_date) || null;
const airedAt = (episode) => new Date(episode.publishedAt).getTime();
const isOver = (game, now) =>
    kickoffOf(game) !== null && now > kickoffOf(game) + GAME_LENGTH;

const weekdayInMiami = (time) =>
    new Date(time).toLocaleDateString("en-US", {
        weekday: "short",
        timeZone: "America/New_York",
    });

export const watchUrl = (videoId) => `https://www.youtube.com/watch?v=${videoId}`;

export const gameLabel = (game) =>
    `${game.season_type === "PRE" ? "Preseason week" : "Week"} ${game.week}`;

export function resultOf(dolphins, opponent) {
    if (dolphins === opponent) return "TIE";
    return dolphins > opponent ? "WIN" : "LOSS";
}

// The preview is the last Wednesday show before the game. The reaction is the
// first show after it. On the 2026 season this never picked a wrong video.
export function findVideo(kind, game, episodes) {
    const kickoff = kickoffOf(game);
    if (!kickoff) return null;
    const byAirDate = [...episodes].sort((a, b) => airedAt(a) - airedAt(b));

    if (kind === "preview") {
        return (
            byAirDate.findLast((episode) => {
                const time = airedAt(episode);
                return (
                    time < kickoff &&
                    time > kickoff - 7 * DAY &&
                    weekdayInMiami(time) === "Wed"
                );
            }) ?? null
        );
    }
    return (
        byAirDate.find((episode) => {
            const time = airedAt(episode);
            return time > kickoff + 2 * HOUR && time < kickoff + 4 * DAY;
        }) ?? null
    );
}

// Shows that aired around a game, newest first, for picking by hand.
export function episodesNear(game, episodes) {
    const kickoff = kickoffOf(game);
    const near = kickoff
        ? episodes.filter((e) => Math.abs(airedAt(e) - kickoff) < 12 * DAY)
        : [];
    return (near.length > 0 ? near : episodes.slice(0, 10)).toSorted(
        (a, b) => airedAt(b) - airedAt(a),
    );
}

function videoTask(kind, game, episodes, now) {
    const url = game[`${kind}_video_url`];
    const id = getYouTubeVideoId(url);
    const suggestion = findVideo(kind, game, episodes);
    const task = (need) => ({ kind, game, need, suggestion });

    if (url && !id) return task(`a ${kind} link that opens for visitors`);
    if (kind === "reaction" && id && id === getYouTubeVideoId(game.preview_video_url)) {
        return task("a reaction video that isn't the preview");
    }
    if (url) return null;
    if (suggestion) return task(`a ${kind} video`);
    // With nothing to suggest, only ask once the reaction is clearly late.
    const late = kind === "reaction" && now > kickoffOf(game) + 4 * DAY;
    return late && isOver(game, now) ? task("a reaction video") : null;
}

// The last game played, the next one, and everything that needs a person,
// newest game first.
export function getWeek(schedule, episodes, now = Date.now()) {
    const games = schedule
        .filter((game) => !game.is_bye_week)
        .sort(
            (a, b) =>
                a.year - b.year ||
                (kickoffOf(a) ?? Infinity) - (kickoffOf(b) ?? Infinity) ||
                a.week - b.week,
        );
    const last = games.findLast((game) => isOver(game, now)) ?? null;
    const next = games.find((game) => !isOver(game, now) && !game.result) ?? null;

    const tasks = [];
    for (const game of games.toReversed()) {
        if (isOver(game, now) && !game.result) {
            tasks.push({ kind: "score", game, need: "a final score" });
        }
        if (game === next && !kickoffOf(game)) {
            tasks.push({ kind: "kickoff", game, need: "a kickoff time" });
        }
        for (const kind of ["reaction", "preview"]) {
            const task = videoTask(kind, game, episodes, now);
            if (task) tasks.push(task);
        }
    }
    return { last, next, tasks };
}

const inWords = new Intl.ListFormat("en-US", { type: "conjunction" });

// One entry for each game that needs something, in the order of its tasks.
export function groupByGame(tasks) {
    return [...new Set(tasks.map((task) => task.game))].map((game) => {
        const own = tasks.filter((task) => task.game === game);
        return {
            game,
            title: `${gameLabel(game)} needs ${inWords.format(own.map((t) => t.need))}`,
            suggestions: Object.fromEntries(
                own.filter((t) => t.suggestion).map((t) => [t.kind, t.suggestion]),
            ),
        };
    });
}

// Whether a game still has a blank: no kickoff time, or it's over and has no
// score or is short a video.
export const isIncomplete = (game, now = Date.now()) =>
    !kickoffOf(game) ||
    (isOver(game, now) &&
        !(game.result && game.preview_video_url && game.reaction_video_url));

// What each video is used for on the schedule, by YouTube ID.
export function videoUses(schedule) {
    const uses = new Map();
    for (const game of schedule) {
        for (const kind of ["preview", "reaction"]) {
            const id = getYouTubeVideoId(game[`${kind}_video_url`]);
            if (id) uses.set(id, `${gameLabel(game)} ${kind}`);
        }
    }
    return uses;
}
