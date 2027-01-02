// Three small sounds that the browser makes itself, so they need no files: the light
// and dark switch, sound turned on, and the Time Machine's trip through the years.
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const scaleNote = (index) => 440 * 2 ** (SCALE[Math.max(0, Math.min(10, index))] / 12);

// A short, quiet room, so the notes don't sound like beeps.
function makeRoom(ctx, out) {
    const input = ctx.createGain();
    const soft = ctx.createBiquadFilter();
    const room = ctx.createConvolver();
    const wet = ctx.createGain();
    const echo = ctx.createBuffer(2, ctx.sampleRate * 0.22, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
        const data = echo.getChannelData(channel);
        for (let i = 0; i < data.length; i++) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 4;
        }
    }
    room.buffer = echo;
    soft.type = "lowpass";
    soft.frequency.value = 8500;
    wet.gain.value = 0.14;
    input.connect(soft);
    input.connect(room).connect(wet).connect(soft);
    soft.connect(out);
    return input;
}

function makeNoise(ctx) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
}

export function createSynth(ctx, destination) {
    const out = makeRoom(ctx, destination);
    const noise = makeNoise(ctx);

    const fadeOut = (at, gain, length) => {
        const node = ctx.createGain();
        node.gain.setValueAtTime(0, at);
        node.gain.linearRampToValueAtTime(gain, at + 0.002);
        node.gain.exponentialRampToValueAtTime(0.0001, at + 0.002 + length);
        node.connect(out);
        return node;
    };
    const tone = (at, frequency, gain, length) => {
        const wave = ctx.createOscillator();
        wave.frequency.value = frequency;
        wave.connect(fadeOut(at, gain, length));
        wave.start(at);
        wave.stop(at + length + 0.05);
    };
    // A struck note: the tone, two fainter ones above it, and the tap of the stick.
    const note = (at, frequency, gain, length) => {
        tone(at, frequency, 0.16 * gain, length);
        tone(at, frequency * 3.93, 0.035 * gain, length * 0.3);
        tone(at, frequency * 9.2, 0.012 * gain, length * 0.1);
        const tap = ctx.createBufferSource();
        const band = ctx.createBiquadFilter();
        tap.buffer = noise;
        band.type = "bandpass";
        band.frequency.value = 1800;
        tap.connect(band).connect(fadeOut(at, 0.03 * gain, 0.012));
        tap.start(at, Math.random() * 0.9);
        tap.stop(at + 0.07);
    };

    return {
        light(at) {
            const pitch = 0.96 + Math.random() * 0.08;
            note(at, 587 * pitch, 0.4, 0.1);
            note(at + 0.07, 880 * pitch, 0.4, 0.14);
        },
        sound(at) {
            note(at, 587.33, 0.7, 0.2);
            note(at + 0.1, 880, 0.7, 0.3);
        },
        // A note for each year, slowing down on the way, then it lands.
        years(at, { jump }) {
            const count = Math.min(9, Math.abs(jump));
            const length = 0.18 + count * 0.045;
            for (let i = 0; i < count; i++) {
                const step = jump < 0 ? 9 - i : 9 - count + i;
                note(at + length * (i / count) ** 1.5, scaleNote(step), 0.35, 0.09);
            }
            note(at + length, 440, 0.8, 0.4);
        },
    };
}
