// Draws a prospect's place in a past draft as a picture to post: a timeline with a
// notch for each player around them, and how far that is from our 2027 rank.
// Same shape and look as the simulator's card.
import {
    AQUA, BODY_FONT, CARD_WIDTH, ORANGE, SOFT, TEAL, box, drawLogo, loadImage, write,
} from "../../simulator/shareCard.js";
import { rankIn } from "./timeMachineModel.js";

export const CARD_HEIGHT = 1350;
const ADDRESS = "the305gridiron.com/time-machine";
const NOTCHES = 7;
// How far our 2027 rank can be from the prospect and still get its own notch.
const REACH = NOTCHES - 2;

// The stretch of that year's class to draw, in order, with the prospect slotted in.
// It's moved to take in the spot we rank them at whenever that's close enough.
export function timeline(data, prospect, year, { samePosition = false } = {}) {
    const pool = data.benchmark
        .filter((p) => p.year === year && (!samePosition || p.position === prospect.position))
        .sort((a, b) => b.grade - a.grade || a.actualPick - b.actualPick);
    const at = pool.filter((p) => p.grade > prospect.grade).length;
    const entrants = pool.toSpliced(at, 0, { ...prospect, selected: true });
    const board = (samePosition ? prospect.positionRank : prospect.rank) - 1;

    let from = at - Math.floor(NOTCHES / 2);
    if (Math.abs(board - at) <= REACH) {
        from = Math.min(from, board);
        from = Math.max(from, board - NOTCHES + 1);
    }
    from = Math.max(0, Math.min(from, entrants.length - NOTCHES));
    const notches = entrants.slice(from, from + NOTCHES).map((p, index) => ({
        ...p,
        rank: rankIn(p.grade, entrants),
        tied: entrants.some((other) => other !== p && other.grade === p.grade),
        isBoardSpot: from + index === board,
    }));
    return {
        notches,
        boardRank: board + 1,
        draftRank: at + 1,
        before: from,
        after: Math.max(0, entrants.length - from - NOTCHES),
    };
}

const AXIS = 252;
const NAME = 306;
const RIGHT = 1020;
const STRIP = 282;
const STRIP_HEIGHT = 142;
const LINE_TOP = STRIP + STRIP_HEIGHT;
const LINE_BOTTOM = 1174;
const END = 46;
const FOOTER = 88;
// Darker than the footer, so the small text on it stays easy to read.
const CHOSEN = "hsl(187, 86%, 26%)";

const small = (color = SOFT, rest = {}) => ({ size: 28, color, font: BODY_FONT, weight: 500, ...rest });

function drawHeader(ctx, logo, prospect, year, samePosition) {
    const background = ctx.createLinearGradient(0, 0, 0, CARD_HEIGHT);
    background.addColorStop(0, "hsl(200, 100%, 17%)");
    background.addColorStop(1, "hsl(207, 100%, 8%)");
    box(ctx, 0, 0, CARD_WIDTH, CARD_HEIGHT, background);
    drawLogo(ctx, logo, 60, 52, 190);
    write(ctx, prospect.name, 286, 124, { size: 92, width: 734, color: "#fff" });
    write(ctx, samePosition ? `vs. the ${year} ${prospect.position} class` : `in the ${year} draft`, 286, 204, {
        size: 80, width: 734, color: AQUA,
    });
    const about = [prospect.position, prospect.school].filter(Boolean).join(", ");
    write(ctx, `${about}. Grade ${prospect.grade.toFixed(1)}`, 286, 244, small(SOFT, { width: 734 }));
    box(ctx, 60, 276, 960, 6, ORANGE);
}

// Our rank, then theirs in that draft, then the difference in words.
function drawDifference(ctx, { boardRank, draftRank, notches }, year, prefix) {
    box(ctx, 0, STRIP, CARD_WIDTH, STRIP_HEIGHT, "rgba(0, 0, 0, 0.35)");
    const tied = notches.find((p) => p.selected).tied ? ", tied" : "";
    const spots = Math.abs(boardRank - draftRank);
    write(ctx, `${prefix}${boardRank}`, 60, STRIP + 84, { size: 88, color: ORANGE });
    write(ctx, "Our 2027 rank", 60, STRIP + 122, small());
    write(ctx, `${prefix}${draftRank}`, 400, STRIP + 84, { size: 88, color: AQUA });
    write(ctx, `In the ${year} draft${tied}`, 400, STRIP + 122, small());
    const words = spots === 0 ? "Same spot" : `${spots} ${spots === 1 ? "spot" : "spots"}`;
    write(ctx, words, RIGHT, STRIP + 84, { size: 88, color: "#fff", align: "right" });
    const way = spots === 0 ? "as our 2027 rank" : `${draftRank < boardRank ? "earlier" : "later"} than we rank them`;
    write(ctx, way, RIGHT, STRIP + 122, small(SOFT, { align: "right" }));
}

function drawTimeline(ctx, { notches, boardRank, draftRank, before, after }, prefix) {
    const step = (LINE_BOTTOM - LINE_TOP - END * 2) / notches.length;
    const middle = (index) => LINE_TOP + END + (index + 0.5) * step;
    const chosen = notches.findIndex((p) => p.selected);
    const board = notches.findIndex((p) => p.isBoardSpot);
    const top = before ? LINE_TOP + 12 : middle(0);
    const bottom = after ? LINE_BOTTOM - 12 : middle(notches.length - 1);

    box(ctx, 0, middle(chosen) - step / 2, CARD_WIDTH, step, CHOSEN);
    box(ctx, AXIS - 3, top, 6, bottom - top, "rgba(255, 255, 255, 0.45)");

    // From our rank to where they land, off the end when our rank is further away.
    const isEarlier = draftRank < boardRank;
    const boardY = board >= 0 ? middle(board) : isEarlier ? bottom : top;
    box(ctx, AXIS - 6, Math.min(boardY, middle(chosen)), 12, Math.abs(boardY - middle(chosen)), ORANGE);
    if (board < 0) {
        const tip = isEarlier ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(AXIS, boardY + 8 * tip);
        ctx.lineTo(AXIS - 20, boardY - 18 * tip);
        ctx.lineTo(AXIS + 20, boardY - 18 * tip);
        ctx.fill();
        write(ctx, `Our 2027 rank: ${prefix}${boardRank}`, NAME, isEarlier ? bottom : top + 20, small(ORANGE, { weight: 600 }));
    }
    write(ctx, "Grade", RIGHT, LINE_TOP + 38, small(SOFT, { align: "right" }));

    notches.forEach((player, index) => {
        const y = middle(index);
        const { selected, isBoardSpot } = player;
        const soft = selected ? "#fff" : SOFT;
        if (index > 0 && index !== chosen && index !== chosen + 1)
            box(ctx, NAME, y - step / 2, RIGHT - NAME, 2, "rgba(255, 255, 255, 0.16)");
        write(ctx, `${prefix}${player.rank}`, 204, y + (player.tied ? 6 : 22), {
            size: 62, width: 144, color: selected ? "#fff" : AQUA, align: "right",
        });
        if (player.tied) write(ctx, "Tied", 204, y + 34, small(soft, { align: "right" }));

        const mark = selected ? "#fff" : isBoardSpot ? ORANGE : SOFT;
        const reach = selected || isBoardSpot ? 24 : 15;
        const thick = selected || isBoardSpot ? 12 : 6;
        box(ctx, AXIS - reach, y - thick / 2, reach * 2, thick, mark);

        write(ctx, player.name, NAME, y + 2, { size: 54, width: 590, color: "#fff" });
        const about = selected
            ? "2027 prospect"
            : `${player.position}, ${player.team.split(" ").at(-1)}, pick ${player.actualPick}`;
        write(ctx, about, NAME, y + 36, small(soft, { width: 440 }));
        write(ctx, player.grade.toFixed(1), RIGHT, y + 2, { size: 54, color: "#fff", align: "right" });
        if (isBoardSpot && !selected)
            write(ctx, "Our 2027 rank", RIGHT, y + 36, small(ORANGE, { weight: 600, align: "right" }));
    });
}

export function drawTimelineCard(ctx, logo, data, prospect, year, samePosition) {
    const line = timeline(data, prospect, year, { samePosition });
    const prefix = samePosition ? prospect.position : "#";
    drawHeader(ctx, logo, prospect, year, samePosition);
    drawDifference(ctx, line, year, prefix);
    drawTimeline(ctx, line, prefix);
    const center = small(SOFT, { align: "center", width: 960 });
    write(ctx, "Ranked by pre-draft grade, not by pick.", CARD_WIDTH / 2, 1207, center);
    const estimate = prospect.gradeStatus ? " 2027 grades are our estimates." : "";
    write(ctx, `Past grades: ESPN.com and NFL.com.${estimate}`, CARD_WIDTH / 2, 1243, center);
    const footer = CARD_HEIGHT - FOOTER;
    box(ctx, 0, footer, CARD_WIDTH, FOOTER, TEAL);
    write(ctx, `Try yours at ${ADDRESS}`, CARD_WIDTH / 2, footer + 60, { size: 46, color: "#fff", align: "center" });
}

export async function makeTimelineCard({ data, prospect, year, samePosition = false }, logoSrc) {
    const [logo] = await Promise.all([
        loadImage(logoSrc),
        document.fonts.load('60px "Bebas Neue"'),
        document.fonts.load("500 28px Inter"),
        document.fonts.load("600 28px Inter"),
    ]);
    const canvas = document.createElement("canvas");
    canvas.width = CARD_WIDTH;
    canvas.height = CARD_HEIGHT;
    drawTimelineCard(canvas.getContext("2d"), logo, data, prospect, year, samePosition);
    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No picture"))), "image/png");
    });
}
