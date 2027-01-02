import { useId, useState } from "react";
import { FormField } from "@/components/ui";
import { useEpisodesQuery } from "@/hooks/useEpisodesQuery";
import { episodesNear, resultOf, watchUrl } from "@/admin/gameTasks";
import { getYouTubeVideoId } from "@/pages/Schedule/scheduleConfig";
import styles from "./FrontOffice.module.css";

const PASTE = "paste";

// "YYYY-MM-DDTHH:mm" in the browser's time zone, the way the input wants it.
function toLocalInput(value) {
    if (!value) return "";
    const date = new Date(Number(value));
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 16);
}

const digits = (value) => value.replace(/\D/g, "").slice(0, 2);

function describeResult(dolphins, other, opponent, isPlayed) {
    if (!isPlayed && dolphins === "" && other === "") {
        return "No score yet. You can still save.";
    }
    if (dolphins === "" || other === "") return "Enter both scores.";
    const [a, b] = [Number(dolphins), Number(other)];
    const result = resultOf(a, b);
    if (result === "TIE") return `Tie, ${a}-${b}`;
    return result === "WIN"
        ? `Dolphins win, ${a}-${b}`
        : `${opponent} win, ${b}-${a}`;
}

function VideoField({ label, url, onChange, game, episodes, found }) {
    const id = useId();
    const currentId = getYouTubeVideoId(url);
    const [pasting, setPasting] = useState(Boolean(url) && !currentId);
    const options = episodesNear(game, episodes);
    const isListed = options.some((episode) => episode.videoId === currentId);

    return (
        <>
            <FormField label={label} htmlFor={id} isSelect>
                <select
                    id={id}
                    value={pasting ? PASTE : (currentId ?? "")}
                    onChange={(event) => {
                        const { value } = event.target;
                        setPasting(value === PASTE);
                        if (value !== PASTE) onChange(value ? watchUrl(value) : "");
                    }}
                >
                    <option value=''>No video</option>
                    {currentId && !isListed && <option value={currentId}>The video it has now</option>}
                    {options.map((episode) => (
                        <option key={episode.videoId} value={episode.videoId}>
                            {new Date(episode.publishedAt).toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                            })}
                            : {episode.title}
                        </option>
                    ))}
                    <option value={PASTE}>Paste a link instead</option>
                </select>
            </FormField>
            {pasting && (
                <FormField label={`${label} link`} htmlFor={`${id}-link`}>
                    <input
                        id={`${id}-link`}
                        type='url'
                        placeholder='https://www.youtube.com/watch?v=…'
                        value={url}
                        onChange={(event) => onChange(event.target.value)}
                    />
                </FormField>
            )}
            {found && found.videoId === currentId && (
                <p className={styles.hint}>We found this one for you. Saving adds it.</p>
            )}
        </>
    );
}

// Edits one game in place. `suggestions` are the videos found for it, by kind,
// filled in ready to save.
// onSave(game, changes) publishes, and throws with a message when it can't.
export default function GameEditor({ game, suggestions = {}, onSave, onCancel }) {
    const scoreId = useId();
    const { data } = useEpisodesQuery();
    const episodes = data?.videos ?? [];
    const opponent = game.opponent_details?.nickname ?? "Opponent";

    const startingUrl = (kind) =>
        suggestions[kind]
            ? watchUrl(suggestions[kind].videoId)
            : (game[`${kind}_video_url`] ?? "");

    // An unplayed game is stored as 0-0, which would look like a real score.
    const [dolphins, setDolphins] = useState(game.result ? String(game.dolphins_score) : "");
    const [other, setOther] = useState(game.result ? String(game.opponents_score) : "");
    const [preview, setPreview] = useState(() => startingUrl("preview"));
    const [reaction, setReaction] = useState(() => startingUrl("reaction"));
    const [kickoff, setKickoff] = useState(toLocalInput(game.game_date));
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    // Only what changed, or a message when something can't be saved.
    const getChanges = () => {
        const changes = {};
        if (dolphins !== "" || other !== "") {
            if (dolphins === "" || other === "") throw new Error("Enter both scores.");
            const scores = {
                dolphins_score: Number(dolphins),
                opponents_score: Number(other),
                result: resultOf(Number(dolphins), Number(other)),
            };
            if (Object.entries(scores).some(([key, value]) => game[key] !== value)) {
                Object.assign(changes, scores);
            }
        } else if (game.result) {
            throw new Error("Enter both scores.");
        }
        for (const [field, value] of [["preview", preview], ["reaction", reaction]]) {
            const key = `${field}_video_url`;
            if (value.trim() === (game[key] ?? "")) continue;
            if (value.trim() && !getYouTubeVideoId(value)) {
                throw new Error(
                    `The ${field} isn't a link visitors can play. Use the one from the video's page on YouTube, not YouTube Studio.`,
                );
            }
            changes[key] = value.trim();
        }
        if (kickoff && kickoff !== toLocalInput(game.game_date)) {
            changes.game_date = new Date(kickoff).getTime();
        }
        return changes;
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");
        try {
            const changes = getChanges();
            if (Object.keys(changes).length === 0) {
                if (!onCancel) throw new Error("Nothing has changed yet.");
                onCancel();
                return;
            }
            setBusy(true);
            await onSave(game, changes);
        } catch (err) {
            setError(err.message);
        }
        setBusy(false);
    };

    return (
        <form className={styles.editor} onSubmit={handleSubmit}>
            <fieldset className={styles.scoreFields}>
                <legend className={styles.srOnly}>Final score</legend>
                <FormField label='Dolphins' htmlFor={`${scoreId}-us`}>
                    <input
                        id={`${scoreId}-us`}
                        inputMode='numeric'
                        autoComplete='off'
                        value={dolphins}
                        onChange={(event) => setDolphins(digits(event.target.value))}
                    />
                </FormField>
                <FormField label={opponent} htmlFor={`${scoreId}-them`}>
                    <input
                        id={`${scoreId}-them`}
                        inputMode='numeric'
                        autoComplete='off'
                        value={other}
                        onChange={(event) => setOther(digits(event.target.value))}
                    />
                </FormField>
                <p className={styles.verdict} aria-live='polite'>
                    {describeResult(dolphins, other, opponent, Boolean(game.result))}
                </p>
            </fieldset>
            <VideoField
                label='Preview video'
                url={preview}
                onChange={setPreview}
                game={game}
                episodes={episodes}
                found={suggestions.preview}
            />
            <VideoField
                label='Reaction video'
                url={reaction}
                onChange={setReaction}
                game={game}
                episodes={episodes}
                found={suggestions.reaction}
            />
            <FormField label='Kickoff, in your time zone' htmlFor={`${scoreId}-kickoff`}>
                <input
                    id={`${scoreId}-kickoff`}
                    type='datetime-local'
                    value={kickoff}
                    onChange={(event) => setKickoff(event.target.value)}
                />
            </FormField>
            {error && <p role='alert' className={styles.error}>Not saved. {error}</p>}
            <div className={styles.actions}>
                <button type='submit' className={styles.primaryBtn} disabled={busy}>
                    {busy ? "Saving…" : "Save to the site"}
                </button>
                {onCancel && (
                    <button type='button' className={styles.linkBtn} onClick={onCancel} disabled={busy}>
                        Cancel
                    </button>
                )}
            </div>
        </form>
    );
}
