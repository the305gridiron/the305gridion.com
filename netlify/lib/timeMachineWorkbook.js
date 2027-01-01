// Turns Josh's draft workbook into the data the Time Machine and Big Board need.
// Read-only: nothing here ever writes to the workbook.
import { compare } from "../../src/pages/TimeMachine/timeMachineModel.js";

const HEADER_ROW = 6; // 1-based, the same on every tab

// Problems Josh can fix in the file. The message is shown as is in the admin.
export class WorkbookError extends Error {}

const isNumber = (v) => typeof v === "number" && Number.isFinite(v);

function readTab(sheets, tab, columns) {
    const sheet = sheets.find((s) => s.sheet === tab);
    if (!sheet) throw new WorkbookError(`The "${tab}" tab is missing or was renamed.`);

    const headers = sheet.data[HEADER_ROW - 1] ?? [];
    const indexes = Object.entries(columns).map(([key, label]) => {
        // A label ending in * matches any header that starts the same way.
        const start = label.endsWith("*") ? label.slice(0, -1) : null;
        const index = start
            ? headers.findIndex((header) => String(header ?? "").startsWith(start))
            : headers.indexOf(label);
        if (index === -1) {
            throw new WorkbookError(
                `The "${tab}" tab has no "${start ?? label}" column in row ${HEADER_ROW}.`,
            );
        }
        return [key, index];
    });

    return sheet.data
        .slice(HEADER_ROW)
        .map((row, i) => ({
            ...Object.fromEntries(indexes.map(([key, index]) => [key, row[index] ?? null])),
            where: `"${tab}" row ${HEADER_ROW + 1 + i}`,
        }))
        .filter((row) => row.name ?? row.year);
}

function requireNumbers(row, fields) {
    for (const [key, label] of Object.entries(fields)) {
        if (!isNumber(row[key])) {
            throw new WorkbookError(
                `${row.where}${row.name ? ` (${row.name})` : ""} has no number for ${label}. ` +
                    "If it looks fine in Excel, let the file finish calculating, save it, and upload it again.",
            );
        }
    }
}

const slug = (value) =>
    value
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

function readProspects(sheets) {
    const prospects = readTab(sheets, "Draft Day Board", {
        rank: "Overall Rank",
        name: "Name",
        position: "Pos",
        positionRank: "Pos Rank",
        school: "School",
        grade: "305 Prospect Grade",
        trueGrade: "305 True Grade",
        gradeStatus: "Grade Status",
        height: "Height",
        weight: "Weight (lb)",
        projection: "2017-26 Typical Round",
        retiredComp: "NFL Comp (Retired)",
        currentComp: "NFL Comp (Current)",
        profile: "Scouting Summary*",
    }).map((row) => {
        requireNumbers(row, {
            rank: "Overall Rank",
            positionRank: "Pos Rank",
            grade: "305 Prospect Grade",
            trueGrade: "305 True Grade",
        });
        if (!row.position) throw new WorkbookError(`${row.where} (${row.name}) has no position.`);
        // Excel likes to turn a height typed as 6-2 into a date.
        if (row.height instanceof Date) {
            throw new WorkbookError(
                `${row.where} (${row.name}) has a date for Height. Type it like 6'2" instead.`,
            );
        }
        const { where: _where, ...prospect } = row;
        return { id: slug(`${row.name} ${row.position}`), ...prospect };
    });

    if (!prospects.length) throw new WorkbookError('The "Draft Day Board" tab has no players.');
    const seen = new Set();
    for (const { id, name, position } of prospects) {
        if (seen.has(id)) {
            throw new WorkbookError(`${name} (${position}) is on the "Draft Day Board" tab twice.`);
        }
        seen.add(id);
    }
    return prospects.sort((a, b) => a.rank - b.rank);
}

function readBenchmark(sheets) {
    return readTab(sheets, "Benchmark Sample", {
        year: "Year",
        name: "Player",
        position: "Pos",
        grade: "305 grade /100",
        actualRound: "Actual round",
        actualPick: "Actual pick",
        team: "Team",
    }).map((row) => {
        requireNumbers(row, {
            year: "Year",
            grade: "305 grade /100",
            actualRound: "Actual round",
            actualPick: "Actual pick",
        });
        const { where: _where, ...player } = row;
        return player;
    });
}

function readCoverage(sheets, benchmark) {
    const rounds = [1, 2, 3, 4, 5, 6, 7];
    const coverage = readTab(sheets, "Coverage", {
        year: "Year",
        totalPicks: "Actual picks",
        graded: "Two-source grades",
        ...Object.fromEntries(rounds.map((r) => [`r${r}`, `R${r} last pick`])),
    }).map((row) => {
        requireNumbers(row, {
            year: "Year",
            totalPicks: "Actual picks",
            graded: "Two-source grades",
            ...Object.fromEntries(rounds.map((r) => [`r${r}`, `R${r} last pick`])),
        });
        const roundEnds = rounds.map((r) => row[`r${r}`]);
        if (roundEnds.some((end, i) => i > 0 && end <= roundEnds[i - 1])) {
            throw new WorkbookError(`The round ends for ${row.year} on the "Coverage" tab are out of order.`);
        }
        const found = benchmark.filter((p) => p.year === row.year).length;
        if (found !== row.graded) {
            throw new WorkbookError(
                `The "Coverage" tab says ${row.graded} graded players for ${row.year}, ` +
                    `but the "Benchmark Sample" tab has ${found}.`,
            );
        }
        return {
            year: row.year,
            totalPicks: row.totalPicks,
            graded: row.graded,
            roundEnds,
        };
    });

    const years = new Set(coverage.map((c) => c.year));
    const orphan = benchmark.find((p) => !years.has(p.year));
    if (orphan) {
        throw new WorkbookError(
            `The "Benchmark Sample" tab has ${orphan.year} players, but the "Coverage" tab has no ${orphan.year} row.`,
        );
    }
    return coverage.sort((a, b) => b.year - a.year);
}

// Every prospect in every year has to land exactly where Excel puts them.
function checkAgainstExcel(sheets, data) {
    const annual = readTab(sheets, "Annual Detail", {
        name: "Player",
        position: "Pos",
        ...Object.fromEntries(
            data.coverage.flatMap(({ year }) => [
                [`${year}overall`, `${year} Overall`],
                [`${year}position`, `${year} Position`],
                [`${year}tier`, `${year} Tier`],
            ]),
        ),
    });
    const byId = new Map(annual.map((row) => [slug(`${row.name} ${row.position}`), row]));

    let checks = 0;
    for (const prospect of data.prospects) {
        const row = byId.get(prospect.id);
        if (!row) {
            throw new WorkbookError(
                `${prospect.name} (${prospect.position}) is on the "Draft Day Board" tab but not on "Annual Detail".`,
            );
        }
        for (const { year } of data.coverage) {
            const ours = compare(data, prospect, year);
            if (
                row[`${year}overall`] !== ours.overallRank ||
                row[`${year}position`] !== ours.positionRank ||
                row[`${year}tier`] !== ours.round
            ) {
                throw new WorkbookError(
                    `${prospect.name} in ${year}: the file says #${row[`${year}overall`]} overall ` +
                        `(${row[`${year}tier`]}), but the grades in it work out to #${ours.overallRank} ` +
                        `(${ours.round}). Let the file finish calculating in Excel, save it, and upload it again.`,
                );
            }
            checks += 1;
        }
    }
    return checks;
}

// `sheets` is read-excel-file's output: [{ sheet, data: rows[][] }]
export function buildTimeMachineData(sheets) {
    const prospects = readProspects(sheets);
    const benchmark = readBenchmark(sheets);
    const coverage = readCoverage(sheets, benchmark);
    const data = { prospects, coverage, benchmark };
    return { data, checks: checkAgainstExcel(sheets, data) };
}

const BOARD_FIELDS = ["height", "weight", "projection", "retiredComp", "currentComp", "profile"];

export const hasBoard = (data) => data?.prospects?.[0]?.projection !== undefined;

// The Time Machine doesn't use the board's long write-ups, so it isn't sent them.
export const withoutBoard = (data) => ({
    ...data,
    prospects: data.prospects.map((prospect) =>
        Object.fromEntries(
            Object.entries(prospect).filter(([key]) => !BOARD_FIELDS.includes(key)),
        ),
    ),
});

// The board in the shape the Big Board page already reads from Xano.
export const toBoard = (data) =>
    data.prospects.map((p) => ({
        id: p.id,
        draft_rank: p.rank,
        position_rank: p.positionRank,
        name: p.name,
        position: p.position,
        college: p.school,
        height: p.height,
        weight: p.weight,
        base_grade: p.grade.toFixed(1),
        draft_range: p.projection,
        nfl_comparison: [p.currentComp, p.retiredComp].filter(Boolean).join(" / "),
        profile: p.profile,
    }));

const PROSPECT_LABELS = {
    rank: "Rank",
    positionRank: "Position rank",
    school: "School",
    grade: "Prospect Grade",
    trueGrade: "True Grade",
    gradeStatus: "Grade status",
    height: "Height",
    weight: "Weight",
    projection: "Projection",
    retiredComp: "Retired comp",
    currentComp: "Current comp",
    profile: "Scouting summary",
};
// Too long to show in full in a list of changes.
const LONG_FIELDS = ["profile"];

// What a refresh would change on the live page.
export function describeChanges(live, next) {
    // Files published before the board came from the workbook lack its fields, so
    // comparing them would list every player.
    const labels = Object.entries(PROSPECT_LABELS).filter(
        ([key]) => hasBoard(live) || !BOARD_FIELDS.includes(key),
    );
    const before = new Map((live?.prospects ?? []).map((p) => [p.id, p]));
    const after = new Set(next.prospects.map((p) => p.id));
    const label = (p) => `${p.name} (${p.position})`;

    const historyKey = (p) => JSON.stringify([p.year, p.name, p.position, p.grade, p.actualRound, p.actualPick, p.team]);
    const oldHistory = new Set((live?.benchmark ?? []).map(historyKey));
    const newHistory = new Set(next.benchmark.map(historyKey));

    return {
        added: next.prospects.filter((p) => !before.has(p.id)).map(label),
        removed: [...before.values()].filter((p) => !after.has(p.id)).map(label),
        changed: next.prospects.flatMap((p) => {
            const old = before.get(p.id);
            if (!old) return [];
            const fields = labels
                .filter(([key]) => old[key] !== p[key])
                .map(([key, name]) =>
                    LONG_FIELDS.includes(key)
                        ? { name, rewritten: true }
                        : { name, from: old[key], to: p[key] },
                );
            return fields.length ? [{ player: label(p), fields }] : [];
        }),
        pastPlayers: {
            added: [...newHistory].filter((k) => !oldHistory.has(k)).length,
            removed: [...oldHistory].filter((k) => !newHistory.has(k)).length,
        },
    };
}
