// Draws a finished draft as a picture to post. Portrait, 4:5, the tallest shape
// that Instagram, X and Facebook all show in full. A lot of trades make it taller.
import { FIRST_NEW_DRAFT_YEAR as DRAFT_YEAR } from "../constants/years.js";
import { TEAM_NAMES } from "./draft2027.js";
import { US } from "./engine.js";
import { tradeOutcome, tradeText } from "./trades.js";

export const CARD_WIDTH = 1080;
const CARD_HEIGHT = 1350;
export const SIMULATOR_ADDRESS = "the305gridiron.com/simulator";

const TEAM = TEAM_NAMES[US];
const HEADER_FONT = '"Bebas Neue", Impact, sans-serif';
export const BODY_FONT = "Inter, Arial, sans-serif";
export const TEAL = "hsl(187, 86%, 33%)";
export const AQUA = "hsl(187, 86%, 60%)";
export const ORANGE = "hsl(33, 82%, 52%)";

// Writes one line, shrinking it until it fits the width.
export function write(ctx, text, x, y, { size, width = Infinity, color, font = HEADER_FONT, weight = 400, align = "left" }) {
    let fitted = size;
    do ctx.font = `${weight} ${fitted}px ${font}`;
    while (ctx.measureText(text).width > width && --fitted > 12);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    ctx.fillText(text, x, y);
}

export function box(ctx, x, y, width, height, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
}

// The logo file is wider than it is tall, so its middle square is used.
export function drawLogo(ctx, logo, x, y, size) {
    const side = Math.min(logo.width, logo.height);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, size * 0.08);
    ctx.clip();
    ctx.drawImage(logo, (logo.width - side) / 2, (logo.height - side) / 2, side, side, x, y, size, size);
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, size * 0.08);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.3)";
    ctx.lineWidth = 3;
    ctx.stroke();
}

const about = ({ position, school }) => `${position}, ${school}`;

export const SOFT = "hsl(197, 30%, 80%)";
const TOP = 282;
const FOOTER = 88;
const ROW = 120;
const SMALLEST_ROW = 80;
const TRADE_LINE = 34;
const TRADE_TEXT = { size: 26, color: SOFT, font: BODY_FONT, weight: 500 };
const TRADE_TEXT_WIDTH = 620;

// Where every row goes. Extra picks and trades make the rows smaller first, down to
// two thirds, and then the card taller, so nothing is ever left off.
function layOut(ctx, drafted, trades) {
    ctx.font = `${TRADE_TEXT.weight} ${TRADE_TEXT.size}px ${TRADE_TEXT.font}`;
    const deals = trades.map((trade) => {
        const lines = [""];
        for (const word of tradeText(trade).replaceAll("No. ", "No.\u00a0").split(" ")) {
            const longer = `${lines.at(-1)} ${word}`.trim();
            if (ctx.measureText(longer).width > TRADE_TEXT_WIDTH) lines.push(word);
            else lines[lines.length - 1] = longer;
        }
        return { trade, lines, height: lines.length * TRADE_LINE + 18 };
    });
    const band = deals.length ? deals.reduce((sum, { height }) => sum + height, 20) : 0;
    const rows = Math.max(8, drafted.length);
    const room = (CARD_HEIGHT - TOP - FOOTER - band) / rows;
    const row = Math.min(ROW, Math.max(SMALLEST_ROW, room));
    return { deals, row, band, height: Math.max(CARD_HEIGHT, Math.round(TOP + rows * row + band + FOOTER)) };
}

// The trades, in a darker band: who with, what for, and how it went.
function drawTrades(ctx, deals, top, height) {
    if (!deals.length) return;
    box(ctx, 0, top, CARD_WIDTH, height, "rgba(0, 0, 0, 0.35)");
    let y = top + 10;
    for (const { trade, lines, height: deal } of deals) {
        const color = trade.forced ? ORANGE : AQUA;
        box(ctx, 0, y + 3, 12, deal - 6, color);
        write(ctx, TEAM_NAMES[trade.team], 60, y + 37, { size: 36, width: 180, color: "#fff" });
        lines.forEach((line, index) => write(ctx, line, 250, y + 35 + index * TRADE_LINE, TRADE_TEXT));
        write(ctx, tradeOutcome(trade), 1020, y + 37, { size: 36, color, align: "right" });
        y += deal;
    }
}

// Every pick in a row of its own, the same size.
function drawCard(ctx, logo, drafted, grade, { deals, row: height, band, height: cardHeight }) {
    const background = ctx.createLinearGradient(0, 0, 0, cardHeight);
    background.addColorStop(0, "hsl(200, 100%, 17%)");
    background.addColorStop(1, "hsl(207, 100%, 8%)");
    box(ctx, 0, 0, CARD_WIDTH, cardHeight, background);
    drawLogo(ctx, logo, 60, 52, 190);
    write(ctx, `My ${DRAFT_YEAR} ${TEAM}`, 286, 140, { size: 92, width: 540, color: "#fff" });
    write(ctx, "Mock draft", 286, 234, { size: 92, width: 540, color: AQUA });
    write(ctx, grade, 940, 188, { size: 168, color: ORANGE, align: "center" });
    write(ctx, "Draft grade", 940, 234, { size: 36, color: SOFT, align: "center" });
    box(ctx, 60, 276, 960, 6, ORANGE);

    const footer = cardHeight - FOOTER;
    drawTrades(ctx, deals, footer - band, band);
    const scale = Math.min(1, height / ROW);
    drafted.forEach(({ slot, player }, index) => {
        const y = TOP + index * height;
        if (index > 0) box(ctx, 60, y, 960, 2, "rgba(255, 255, 255, 0.16)");
        write(ctx, String(slot.overall), 190, y + height / 2 + 26 * scale, { size: 78 * scale, color: AQUA, align: "right" });
        write(ctx, player.name, 224, y + height / 2 + 4 * scale, { size: 60 * scale, width: 610, color: "#fff" });
        write(ctx, about(player), 224, y + height / 2 + 39 * scale, {
            size: 27 * scale, width: 610, color: SOFT, font: BODY_FONT, weight: 500,
        });
        write(ctx, `Round ${slot.round}`, 1020, y + height / 2 + 16 * scale, { size: 38 * scale, color: SOFT, align: "right" });
    });

    box(ctx, 0, footer, CARD_WIDTH, FOOTER, TEAL);
    write(ctx, `Run yours at ${SIMULATOR_ADDRESS}`, CARD_WIDTH / 2, footer + 60, { size: 46, color: "#fff", align: "center" });
}

export const loadImage = async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    return image;
};

// drafted is Miami's picks in order, as { slot, player }, and grade is the draft's
// letter. Resolves to a PNG and its height.
export async function makeShareCard(drafted, trades, grade, logoSrc) {
    const [logo] = await Promise.all([
        loadImage(logoSrc),
        document.fonts.load('60px "Bebas Neue"'),
        document.fonts.load("500 27px Inter"),
    ]);
    const canvas = document.createElement("canvas");
    canvas.width = CARD_WIDTH;
    const ctx = canvas.getContext("2d");
    const layout = layOut(ctx, drafted, trades);
    // Setting a size clears the canvas, so this comes before the drawing.
    canvas.height = layout.height;
    drawCard(ctx, logo, drafted, grade, layout);
    const blob = await new Promise((resolve, reject) => {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No picture"))), "image/png");
    });
    return { blob, height: layout.height };
}
