// Plays the site's sounds. Loaded only once a visitor turns sound on.
import { createSynth } from "./synth";

const URLS = import.meta.glob("./audio/*.mp3", { query: "?url&no-inline", import: "default", eager: true });
// A new one of these takes over from the last.
const BIG = ["accept", "reject", "force"];
// Our chime, and the seconds until each version has landed and is only ringing out.
// One waits for another to land, so a quick pick never cuts the chime short.
const CHIMES = { clock: 1.45, draft: 0.6, done: 2.5 };
// Everything plays a touch below the level it was recorded at.
const VOLUME = 0.8;
const SMALL = ["tick1", "tick2", "tick3", "on", "off", "undo"];

export function createPlayer(ctx) {
    const out = ctx.createGain();
    out.gain.value = VOLUME;
    out.connect(ctx.destination);
    const synth = createSynth(ctx, out);
    const files = new Map();
    let ringing = [];
    let chimeFreeAt = 0;
    let lastBig = null;
    let tickTurn = 0;

    async function fetchSound(name) {
        const response = await fetch(URLS[`./audio/${name}.mp3`]);
        if (!response.ok) throw new Error(`Couldn't load the ${name} sound`);
        const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
        // MP3s can start with a sliver of silence, which would make a click feel late.
        const data = buffer.getChannelData(0);
        const start = data.findIndex((sample) => Math.abs(sample) >= 0.002);
        return { buffer, offset: Math.max(0, start) / buffer.sampleRate };
    }

    function load(name) {
        if (!files.has(name)) {
            const file = fetchSound(name);
            files.set(name, file);
            file.catch(() => files.delete(name));
        }
        return files.get(name);
    }

    function start({ buffer, offset }, { gain = 1, rate = 1, when = 0 } = {}) {
        const source = ctx.createBufferSource();
        const volume = ctx.createGain();
        source.buffer = buffer;
        source.playbackRate.value = rate;
        volume.gain.value = gain;
        source.connect(volume).connect(out);
        source.start(when, offset);
        return volume;
    }

    const hush = () => {
        lastBig = null;
        chimeFreeAt = 0;
        ringing.forEach(({ gain }) => gain.setTargetAtTime(0, ctx.currentTime, 0.03));
        ringing = [];
    };

    const warm = (everything) => {
        (everything ? [...SMALL, ...BIG, ...Object.keys(CHIMES)] : ["on", "off"]).forEach((name) => load(name).catch(() => {}));
    };

    async function play(name, { near = 0, jump = 0, on = true } = {}) {
        if (synth[name]) return synth[name](ctx.currentTime + 0.005, { jump });
        if (CHIMES[name]) {
            const mine = lastBig;
            const sound = await load(name);
            if (lastBig !== mine) return;
            const when = Math.max(ctx.currentTime, chimeFreeAt);
            // Far behind a run of very quick picks, it's better to skip one than lag.
            if (when - ctx.currentTime > 1.6 && name !== "done") return;
            chimeFreeAt = when + CHIMES[name];
            ringing = [...ringing.slice(-2), start(sound, { when })];
            return;
        }
        if (BIG.includes(name)) {
            const mine = {};
            lastBig = mine;
            const sound = await load(name);
            if (lastBig !== mine) return;
            hush();
            ringing = [start(sound)];
            return;
        }
        if (name === "undo") hush();
        if (name === "tick") {
            // A drum tap for each pick, climbing as our turn comes up.
            tickTurn = (tickTurn % 3) + 1;
            start(await load(`tick${tickTurn}`), { gain: 0.7 + near * 0.5, rate: 0.9 + near * 0.45 });
            return;
        }
        const file = name === "select" ? (on ? "on" : "off") : name;
        start(await load(file), { rate: 0.97 + Math.random() * 0.06 });
    }

    return { hush, warm, play };
}
