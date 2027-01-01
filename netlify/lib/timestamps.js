// The rules for show timestamps: reading a transcript, checking a list against
// YouTube's chapter rules, and placing it in a description. The admin screen uses
// this file too, so its preview is exactly what gets saved.

export class TimestampError extends Error {}

export const HEADING = "⏰ Time Stamps";
const MAX_DESCRIPTION_BYTES = 5000;
const MIN_CHAPTER_SECONDS = 10;
const CHUNK_SECONDS = 10;

const TIME = String.raw`(?:\d{1,2}:)?\d{1,2}:\d{2}`;
const LINE = new RegExp(String.raw`^\s*(${TIME})\s*(?:[-–—:|]\s*)?(\S.*)$`);
const HEADING_LINE = /^\W*time\s?stamps?\W*$/i;

// Mostly hashtags: a few shows have one with a space in it, such as "#AFC East".
function isHashtagLine(line) {
    const words = line.trim().split(/\s+/);
    return words[0].startsWith("#") && words.filter((word) => word.startsWith("#")).length > words.length / 2;
}

const toSeconds = (time) =>
    time.split(":").reduce((total, part) => total * 60 + Number(part), 0);

export function formatTime(seconds) {
    const pad = (number) => String(number).padStart(2, "0");
    const hours = Math.floor(seconds / 3600);
    const rest = `${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;
    return hours ? `${hours}:${rest}` : rest;
}

export const formatChapters = (chapters) =>
    chapters.map(({ seconds, title }) => `${formatTime(seconds)} - ${title}`).join("\n");

// "PT1H11M5S", as YouTube writes a video's length.
export function durationSeconds(iso = "") {
    const [, days, hours, minutes, seconds] =
        iso.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/) ?? [];
    return (Number(days ?? 0) * 24 + Number(hours ?? 0)) * 3600 +
        Number(minutes ?? 0) * 60 + Number(seconds ?? 0);
}

// Typed text to a checked list. Throws a message a person can act on.
export function parseChapters(text, duration = 0) {
    const lines = text.split(/\r?\n/).filter((line) => line.trim() && !HEADING_LINE.test(line));
    const chapters = lines.map((line) => {
        const [, time, title] = line.match(LINE) ?? [];
        if (!time) throw new TimestampError(`This line needs a time and a title: "${line.trim()}"`);
        if (/[<>]/.test(title)) throw new TimestampError(`YouTube doesn't allow < or > in a description: "${line.trim()}"`);
        return { seconds: toSeconds(time), title: title.trim() };
    });

    if (chapters.length < 3) throw new TimestampError("YouTube needs at least three timestamps.");
    if (chapters[0].seconds !== 0) throw new TimestampError("The first timestamp has to be 00:00.");
    chapters.forEach(({ seconds }, index) => {
        if (index && seconds - chapters[index - 1].seconds < MIN_CHAPTER_SECONDS) {
            throw new TimestampError(
                `${formatTime(seconds)} has to be at least ${MIN_CHAPTER_SECONDS} seconds after the line above it.`,
            );
        }
        if (duration && seconds > duration - MIN_CHAPTER_SECONDS) {
            throw new TimestampError(`${formatTime(seconds)} is past the end of the show.`);
        }
    });
    return chapters;
}

// Where the description's own timestamps start and end, heading included.
function findBlock(lines) {
    const isTime = (line) => LINE.test(line);
    const first = lines.findIndex(isTime);
    if (first === -1) return null;
    let end = first;
    for (let i = first; i < lines.length && (isTime(lines[i]) || !lines[i].trim()); i++) {
        if (isTime(lines[i])) end = i;
    }
    // One stray time, such as "7:30 PM ET", isn't a list of timestamps.
    if (lines.slice(first, end + 1).filter(isTime).length < 3) return null;

    let start = first;
    while (start > 0 && !lines[start - 1].trim()) start--;
    start = start > 0 && HEADING_LINE.test(lines[start - 1]) ? start - 1 : first;
    return { start, end };
}

export function currentTimestamps(description) {
    const lines = description.split("\n");
    const block = findBlock(lines);
    return block
        ? lines.slice(block.start, block.end + 1).filter((line) => LINE.test(line)).join("\n")
        : "";
}

// Puts the list above the hashtags, in place of any list that's already there.
// Everything else in the description stays as Josh wrote it.
export function placeTimestamps(description, chapters) {
    const lines = description.split("\n");
    const block = findBlock(lines);
    if (block) lines.splice(block.start, block.end - block.start + 1);

    const hashtags = lines.findIndex(isHashtagLine);
    const at = hashtags === -1 ? lines.length : hashtags;
    const before = lines.slice(0, at).join("\n").trimEnd();
    const after = lines.slice(at).join("\n").trimStart();
    const result = [before, `${HEADING}\n${formatChapters(chapters)}`, after]
        .filter(Boolean)
        .join("\n\n");

    const over = new TextEncoder().encode(result).length - MAX_DESCRIPTION_BYTES;
    if (over > 0) {
        throw new TimestampError(
            `That makes the description about ${over} characters too long for YouTube. Shorten or remove a few lines.`,
        );
    }
    return result;
}

// Captions as SRT, or text copied from YouTube's transcript panel, to lines of
// "[mm:ss] words" about ten seconds apart.
export function readTranscript(text) {
    const cues = [];
    for (const raw of text.split(/\r?\n/)) {
        const line = raw.trim();
        const srt = line.match(/^(\d{2}:\d{2}:\d{2})[,.]\d{3}\s*-->/);
        const copied = line.match(new RegExp(`^(${TIME})(?:\\s+(.*))?$`));
        if (srt) cues.push({ seconds: toSeconds(srt[1]), words: [] });
        else if (copied) cues.push({ seconds: toSeconds(copied[1]), words: copied[2] ? [copied[2]] : [] });
        else if (line && !/^\d+$/.test(line)) cues.at(-1)?.words.push(line);
    }

    const chunks = [];
    for (const { seconds, words } of cues) {
        if (!words.length) continue;
        const last = chunks.at(-1);
        if (last && seconds - last.seconds < CHUNK_SECONDS) last.words.push(...words);
        else chunks.push({ seconds, words: [...words] });
    }
    if (chunks.length < 10) {
        throw new TimestampError("That transcript is empty or has no times in it.");
    }
    return chunks.map(({ seconds, words }) => `[${formatTime(seconds)}] ${words.join(" ")}`).join("\n");
}
