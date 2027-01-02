// Draws a finished draft as a picture to post. Portrait, 4:5, the tallest shape
// that Instagram, X and Facebook all show in full.
import { FIRST_NEW_DRAFT_YEAR as DRAFT_YEAR } from "../constants/years.js";
import { TEAM_NAMES } from "./draft2027.js";
import { OUR_SLOTS, US } from "./engine.js";

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;
export const SIMULATOR_ADDRESS = "the305gridiron.com/simulator";

const TEAM = TEAM_NAMES[US];
const HEADER_FONT = '"Bebas Neue", Impact, sans-serif';
const BODY_FONT = "Inter, Arial, sans-serif";
const TEAL = "hsl(187, 86%, 33%)";
const AQUA = "hsl(187, 86%, 60%)";
const ORANGE = "hsl(33, 82%, 52%)";

// Writes one line, shrinking it until it fits the width.
function write(ctx, text, x, y, { size, width = Infinity, color, font = HEADER_FONT, weight = 400, align = "left" }) {
    let fitted = size;
    do ctx.font = `${weight} ${fitted}px ${font}`;
    while (ctx.measureText(text).width > width && --fitted > 12);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    ctx.fillText(text, x, y);
}

function box(ctx, x, y, width, height, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
}

// The logo file is wider than it is tall, so its middle square is used.
function drawLogo(ctx, logo, x, y, size) {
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

// Every pick in a row of its own, the same size.
function drawCard(ctx, logo, players, grade) {
    const background = ctx.createLinearGradient(0, 0, 0, CARD_HEIGHT);
    background.addColorStop(0, "hsl(200, 100%, 17%)");
    background.addColorStop(1, "hsl(207, 100%, 8%)");
    box(ctx, 0, 0, CARD_WIDTH, CARD_HEIGHT, background);
    drawLogo(ctx, logo, 60, 52, 190);
    write(ctx, `My ${DRAFT_YEAR} ${TEAM}`, 286, 140, { size: 92, width: 540, color: "#fff" });
    write(ctx, "Mock draft", 286, 234, { size: 92, width: 540, color: AQUA });
    write(ctx, grade, 940, 188, { size: 168, color: ORANGE, align: "center" });
    write(ctx, "Draft grade", 940, 234, { size: 36, color: "hsl(197, 30%, 80%)", align: "center" });
    box(ctx, 60, 276, 960, 6, ORANGE);

    const top = 282;
    const height = 120;
    players.forEach((player, index) => {
        const slot = OUR_SLOTS[index];
        const y = top + index * height;
        if (index > 0) box(ctx, 60, y, 960, 2, "rgba(255, 255, 255, 0.16)");
        write(ctx, String(slot.overall), 190, y + 86, { size: 78, color: AQUA, align: "right" });
        write(ctx, player.name, 224, y + 64, { size: 60, width: 610, color: "#fff" });
        write(ctx, about(player), 224, y + 99, {
            size: 27, width: 610, color: "hsl(197, 30%, 80%)", font: BODY_FONT, weight: 500,
        });
        write(ctx, `Round ${slot.round}`, 1020, y + 76, { size: 38, color: "hsl(197, 30%, 80%)", align: "right" });
    });

    box(ctx, 0, 1262, CARD_WIDTH, 88, TEAL);
    write(ctx, `Run yours at ${SIMULATOR_ADDRESS}`, CARD_WIDTH / 2, 1322, { size: 46, color: "#fff", align: "center" });
}

const loadImage = async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    return image;
};

// players are Miami's picks in order, and grade is the draft's letter. Resolves to a PNG.
export async function makeShareCard(players, grade, logoSrc) {
    const [logo] = await Promise.all([
        loadImage(logoSrc),
        document.fonts.load('60px "Bebas Neue"'),
        document.fonts.load("500 27px Inter"),
    ]);
    const canvas = document.createElement("canvas");
    canvas.width = CARD_WIDTH;
    canvas.height = CARD_HEIGHT;
    drawCard(canvas.getContext("2d"), logo, players, grade);
    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No picture"))), "image/png");
    });
}
