// Each draft prospect's college seasons, for the draft simulator.
//
// GET                                       public: the saved copy, for the simulator
// POST { action: "load" }                    admin: the saved copy
// POST { action: "refresh", year, players }  admin: read one season again and save it
//
// The stats come from collegefootballdata.com, which is only asked when someone
// presses Refresh in the admin. Fans only ever get the saved copy. Start with the current season, which is the one that matches
// our players to theirs. Its terms allow showing the stats but not passing on the
// raw data, so the copy stays in Netlify's storage and out of this public
// repository. CFBD_API_KEY is set in Netlify's environment variables.
import { getStore } from "@netlify/blobs";
import {
    CURRENT_SEASON,
    CollegeStatsError,
    DRAFT_YEAR,
    SEASONS,
    cleanPlayers,
    joinSeasons,
    matchPlayers,
    onlyShown,
    pickSeason,
} from "../lib/collegeStats.js";
import { isAdmin, json } from "../lib/http.js";

// Stats change a few times a season, so Netlify and browsers can keep them a while.
const CACHE = {
    "Cache-Control": "public, max-age=3600",
    "Netlify-CDN-Cache-Control": "public, durable, max-age=3600, stale-while-revalidate=86400",
};

const MATCHES_KEY = `${DRAFT_YEAR}/matches`;
const seasonKey = (year) => `${DRAFT_YEAR}/seasons/${year}`;
const read = (store, key) => store.get(key, { type: "json" });

async function ask(path, params) {
    const key = process.env.CFBD_API_KEY?.trim();
    if (!key) {
        throw new CollegeStatsError(
            "The stats key isn't set up yet. Add CFBD_API_KEY in Netlify's environment variables, then redeploy.",
        );
    }
    let response;
    try {
        response = await fetch(`https://api.collegefootballdata.com${path}?${new URLSearchParams(params)}`, {
            headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
            signal: AbortSignal.timeout(20000),
        });
    } catch {
        throw new CollegeStatsError("CollegeFootballData didn't respond. Try again in a minute.");
    }
    if ([401, 403].includes(response.status)) {
        throw new CollegeStatsError("CollegeFootballData didn't accept the key. Check CFBD_API_KEY in Netlify.");
    }
    if (response.status === 429) {
        throw new CollegeStatsError("This month's free CollegeFootballData lookups are used up.");
    }
    if (!response.ok) {
        console.error(path, response.status, (await response.text()).slice(0, 500));
        throw new CollegeStatsError(
            `CollegeFootballData turned down the ${params.year} lookup (error ${response.status}). Nothing was changed for that season.`,
        );
    }
    const rows = await response.json().catch(() => null);
    if (!Array.isArray(rows) || rows.length === 0) {
        throw new CollegeStatsError(`CollegeFootballData sent nothing for ${params.year}. Try again in a minute.`);
    }
    return rows;
}

async function refresh(store, year, players) {
    if (!SEASONS.includes(year)) throw new CollegeStatsError("Unknown season.");
    const [roster, stats] = await Promise.all([
        ask("/roster", { year }),
        ask("/stats/player/season", { year, seasonType: "both" }),
    ]);

    let ids = (await read(store, MATCHES_KEY))?.ids;
    if (year === CURRENT_SEASON) {
        ids = matchPlayers(cleanPlayers(players), roster);
        if (Object.keys(ids).length === 0) {
            throw new CollegeStatsError("None of our players were on CollegeFootballData's rosters, so nothing was saved.");
        }
        await store.setJSON(MATCHES_KEY, { ids, updatedAt: new Date().toISOString() });
    }
    if (!ids) throw new CollegeStatsError(`Refresh ${CURRENT_SEASON} first.`);

    await store.setJSON(seasonKey(year), { year, players: pickSeason(ids, roster, stats) });
    return { year };
}

async function load(store) {
    const [matches, ...seasons] = await Promise.all([
        read(store, MATCHES_KEY),
        ...SEASONS.map((year) => read(store, seasonKey(year))),
    ]);
    const saved = seasons.filter(Boolean);
    return {
        seasons: SEASONS,
        missingSeasons: SEASONS.filter((year) => !saved.some((season) => season.year === year)),
        updatedAt: matches?.updatedAt ?? null,
        players: matches ? joinSeasons(matches.ids, saved) : {},
    };
}

export default async function handler(request, context) {
    try {
        const isGet = request.method === "GET";
        if (!isGet && request.method !== "POST") return json({ error: "Method not allowed." }, 405);
        if (!isGet && !(await isAdmin(request))) return json({ error: "Please log in again." }, 401);

        // Deploy previews get their own copy, so testing one never changes the live site.
        const store = getStore({
            name: `college-stats-${context.deploy?.context ?? "dev"}`,
            consistency: "strong",
        });
        if (isGet) {
            const { updatedAt, missingSeasons, players } = await load(store);
            // Not kept until every season is in, so a load in progress isn't shown for an hour.
            const isComplete = Boolean(updatedAt) && missingSeasons.length === 0;
            return json({ updatedAt, players: onlyShown(players) }, 200, isComplete ? CACHE : {});
        }
        const { action, year, players } = await request.json().catch(() => ({}));
        if (action === "load") return json(await load(store));
        if (action === "refresh") return json(await refresh(store, Number(year), players));
        return json({ error: "Unknown action." }, 400);
    } catch (error) {
        if (error instanceof CollegeStatsError) return json({ error: error.message }, 422);
        console.error(error);
        return json({ error: "Something went wrong on the site's side. Try again in a minute." }, 500);
    }
}
