// The rules for show timestamps: reading a transcript, and checking a list against
// YouTube's chapter rules. Used by the admin screen too.

export class TimestampError extends Error {}

const HEADING = "⏰ Time Stamps";
const MIN_CHAPTER_SECONDS = 10;
const CHUNK_SECONDS = 10;

const TIME = String.raw`(?:\d{1,2}:)?\d{1,2}:\d{2}`;
const LINE = new RegExp(String.raw`^\s*(${TIME})\s*(?:[-–—:|]\s*)?(\S.*)$`);
const HEADING_LINE = /^\W*time\s?stamps?\W*$/i;

export const toSeconds = (time) =>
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

// Where a draft in progress is kept, for the two functions that share it. Deploy
// previews have their own.
export const jobStore = (context) => ({
    name: `timestamp-jobs-${context.deploy?.context ?? "dev"}`,
    consistency: "strong",
});
export const isJob = (job) => /^[\da-f-]{36}$/.test(job ?? "");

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

export const hasTimestamps = (description) =>
    description.split("\n").filter((line) => LINE.test(line)).length >= 3;

// What gets pasted into the description, above the hashtags.
export const toBlock = (chapters) => `${HEADING}\n${formatChapters(chapters)}`;

// Text copied from YouTube's transcript panel to lines of "[mm:ss] words" about
// ten seconds apart.
export function readTranscript(text) {
    const cues = [];
    for (const raw of text.split(/\r?\n/)) {
        const line = raw.trim();
        const copied = line.match(new RegExp(`^(${TIME})(?:\\s+(.*))?$`));
        if (copied) cues.push({ seconds: toSeconds(copied[1]), words: copied[2] ? [copied[2]] : [] });
        else if (line) cues.at(-1)?.words.push(line);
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
