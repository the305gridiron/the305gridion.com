import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
    connectYouTube,
    saveTimestamps,
    startTimestamps,
    undoTimestamps,
    writeTimestamps,
} from "@/admin/timestampsAdmin";
import { watchUrl } from "@/admin/gameTasks";
import { FormField } from "@/components/ui";
import { currentTimestamps, parseChapters, placeTimestamps } from "../../../netlify/lib/timestamps.js";
import styles from "./FrontOffice.module.css";

const SIGN_IN_RESULTS = {
    connected: "YouTube is connected.",
    "wrong-channel": "That was a different channel. Connect again and pick The 305 Gridiron on Google's screen.",
    expired: "That sign-in took too long or was already used. Connect again.",
    failed: "Google didn't finish the sign-in. Connect again.",
};

const formatDate = (iso) =>
    new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

// What the description would become, or why it can't.
function preview(description, text) {
    try {
        return { description: placeTimestamps(description, parseChapters(text)) };
    } catch (error) {
        return { problem: error.message };
    }
}

function Setup({ missing, connected, result }) {
    const [error, setError] = useState("");
    const connect = async () => {
        setError("");
        try {
            window.location.assign((await connectYouTube()).url);
        } catch (err) {
            setError(err.message);
        }
    };

    if (missing.length > 0) {
        return (
            <div className={`${styles.card} ${styles.taskCard}`}>
                <h3 className={styles.cardTitle}>This needs setting up first</h3>
                <p>Add these in Netlify's environment variables, then redeploy: {missing.join(", ")}.</p>
            </div>
        );
    }
    if (connected) return null;
    return (
        <div className={`${styles.card} ${styles.taskCard}`}>
            <h3 className={styles.cardTitle}>Connect YouTube</h3>
            <p>Sign in once with the Google account that owns the channel, so the site can read captions and save descriptions.</p>
            {(error || result) && <p role='alert' className={styles.error}>{error || SIGN_IN_RESULTS[result]}</p>}
            <button type='button' className={styles.primaryBtn} onClick={connect}>Connect YouTube</button>
        </div>
    );
}

// One show at a time. Remounted for each show, so nothing carries over.
function ShowEditor({ video, onDescription }) {
    const [description, setDescription] = useState(video.description);
    const [text, setText] = useState(() => currentTimestamps(video.description));
    const [transcript, setTranscript] = useState("");
    const [busy, setBusy] = useState("");
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [canUndo, setCanUndo] = useState(false);

    const live = currentTimestamps(description);
    const next = text.trim() ? preview(description, text) : null;
    const isSaved = next?.description === description;

    const run = async (name, action) => {
        setBusy(name);
        setError("");
        setMessage("");
        try {
            await action();
        } catch (err) {
            setError(err.message);
        }
        setBusy("");
    };
    const update = (value) => {
        setDescription(value);
        onDescription(video.videoId, value);
    };

    const write = () =>
        run("write", async () => {
            const result = await writeTimestamps(video.videoId, transcript.trim() || undefined);
            setText(result.text);
            setDescription(result.description);
            setMessage("Drafted. Check a few times and names, then save.");
        });
    const save = () =>
        run("save", async () => {
            update((await saveTimestamps(video.videoId, text, description)).description);
            setCanUndo(true);
            setMessage("Saved to YouTube.");
        });
    const undo = () =>
        run("undo", async () => {
            const result = await undoTimestamps(video.videoId);
            update(result.description);
            setCanUndo(false);
            setMessage("The description is back to how it was.");
        });

    return (
        <>
            <p className={styles.soft}>
                {live ? "This show already has timestamps. " : "No timestamps yet. "}
                <a href={watchUrl(video.videoId)} target='_blank' rel='noreferrer'>Watch it on YouTube</a>
            </p>

            <div className={styles.actions}>
                <button
                    type='button'
                    className={text ? styles.secondaryBtn : styles.primaryBtn}
                    onClick={write}
                    disabled={Boolean(busy)}
                >
                    {busy === "write" ? "Writing, up to a minute…" : text ? "Write a new set" : "Write timestamps"}
                </button>
            </div>

            <details className={styles.changes}>
                <summary>Use a pasted transcript instead</summary>
                <p className={styles.soft}>
                    For when YouTube won't hand over the captions. On the video's page, press Show transcript, then copy it all.
                </p>
                <FormField label='Transcript' htmlFor='timestamps-transcript'>
                    <textarea
                        id='timestamps-transcript'
                        rows={4}
                        value={transcript}
                        onChange={(event) => setTranscript(event.target.value)}
                    />
                </FormField>
            </details>

            {(text || next) && (
                <FormField label='Timestamps' htmlFor='timestamps-text'>
                    <textarea
                        id='timestamps-text'
                        rows={16}
                        value={text}
                        onChange={(event) => setText(event.target.value)}
                        disabled={Boolean(busy)}
                    />
                </FormField>
            )}

            {next?.description && !isSaved && (
                <details className={styles.changes}>
                    <summary>See the whole description</summary>
                    <p className={styles.descriptionPreview}>{next.description}</p>
                </details>
            )}
            {next?.problem && <p role='alert' className={styles.error}>{next.problem}</p>}
            {error && <p role='alert' className={styles.error}>{error}</p>}
            {message && <p role='status'>{message}</p>}

            {(next || canUndo) && (
                <div className={styles.saveBar}>
                    <button
                        type='button'
                        className={styles.primaryBtn}
                        onClick={save}
                        disabled={Boolean(busy) || !next?.description || isSaved}
                    >
                        {busy === "save" ? "Saving…" : "Save to YouTube"}
                    </button>
                    {canUndo && (
                        <button type='button' className={styles.linkBtn} onClick={undo} disabled={Boolean(busy)}>
                            {busy === "undo" ? "Undoing…" : "Undo"}
                        </button>
                    )}
                </div>
            )}
        </>
    );
}

export default function TimestampsAdmin() {
    const [params] = useSearchParams();
    const [data, setData] = useState(null);
    const [loadError, setLoadError] = useState("");
    const [videoId, setVideoId] = useState("");

    useEffect(() => {
        startTimestamps()
            .then((result) => {
                setData(result);
                setVideoId(result.videos[0]?.videoId ?? "");
            })
            .catch((error) => setLoadError(error.message));
    }, []);

    if (loadError) return <div className={styles.column}><p role='alert'>{loadError}</p></div>;
    if (!data) return <div className={styles.column}><p>Loading…</p></div>;

    const { missing, connected, videos } = data;
    const isReady = missing.length === 0 && connected;
    const video = videos.find((item) => item.videoId === videoId);
    const setDescription = (id, description) =>
        setData((current) => ({
            ...current,
            videos: current.videos.map((item) => (item.videoId === id ? { ...item, description } : item)),
        }));

    return (
        <div className={styles.column}>
            <div>
                <h2 className={styles.pageTitle}>Timestamps</h2>
                <p className={styles.soft}>
                    Written from the show's captions, then added above the hashtags. Nothing changes on YouTube until you save.
                </p>
            </div>
            <Setup missing={missing} connected={connected} result={params.get("youtube")} />
            {isReady && video && (
                <>
                    <FormField label='Show' htmlFor='timestamps-show' isSelect>
                        <select
                            id='timestamps-show'
                            value={videoId}
                            onChange={(event) => setVideoId(event.target.value)}
                        >
                            {videos.map((item) => (
                                <option key={item.videoId} value={item.videoId}>
                                    {currentTimestamps(item.description) ? "✓ " : ""}
                                    {formatDate(item.publishedAt)}: {item.title}
                                </option>
                            ))}
                        </select>
                    </FormField>
                    <ShowEditor key={videoId} video={video} onDescription={setDescription} />
                </>
            )}
        </div>
    );
}
