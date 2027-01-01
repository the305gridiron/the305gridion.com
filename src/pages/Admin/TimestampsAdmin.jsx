import { useEffect, useState } from "react";
import { Copy } from "lucide-react";
import { loadShows, writeTimestamps } from "@/admin/timestampsAdmin";
import { watchUrl } from "@/admin/gameTasks";
import { FormField } from "@/components/ui";
import { hasTimestamps, parseChapters, toBlock } from "../../../netlify/lib/timestamps.js";
import styles from "./FrontOffice.module.css";

const formatDate = (iso) =>
    new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

// The block to paste, or why YouTube would refuse it.
function check(text) {
    try {
        return { block: toBlock(parseChapters(text)) };
    } catch (error) {
        return { problem: error.message };
    }
}

// One show at a time. Remounted for each show, so nothing carries over.
function ShowEditor({ video }) {
    const [text, setText] = useState("");
    const [transcript, setTranscript] = useState("");
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const { block, problem } = text.trim() ? check(text) : {};

    const write = async () => {
        setBusy(true);
        setError("");
        setMessage("");
        try {
            setText((await writeTimestamps(video.videoId, transcript.trim() || undefined)).text);
            setMessage("Check a few times and names, then copy.");
        } catch (err) {
            setError(err.message);
        }
        setBusy(false);
    };

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(block);
            setMessage("Copied. Paste it above the hashtags.");
        } catch {
            setMessage("Your browser wouldn't copy it. Select the text and copy it yourself.");
        }
    };

    return (
        <>
            <p className={styles.soft}>
                {hasTimestamps(video.description) ? "This show already has timestamps. " : "No timestamps yet. "}
                <a href={watchUrl(video.videoId)} target='_blank' rel='noreferrer'>Watch it on YouTube</a>
            </p>

            <div className={styles.actions}>
                <button
                    type='button'
                    className={text ? styles.secondaryBtn : styles.primaryBtn}
                    onClick={write}
                    disabled={busy}
                >
                    {busy ? "Writing…" : text ? "Write a new set" : "Write timestamps"}
                </button>
                {busy && <span className={styles.soft} role='status'>This can take a few minutes. Keep this page open.</span>}
            </div>

            <details className={styles.changes}>
                <summary>Use a pasted transcript instead</summary>
                <p className={styles.soft}>
                    For when Gemini can't take the video. On the video's page, press Show transcript, then copy it all.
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

            {error && <p role='alert' className={styles.error}>{error}</p>}

            {(text || message) && (
                <>
                    <FormField label='Timestamps' htmlFor='timestamps-text'>
                        <textarea
                            id='timestamps-text'
                            rows={16}
                            value={text}
                            onChange={(event) => setText(event.target.value)}
                            disabled={busy}
                        />
                    </FormField>
                    {problem && <p role='alert' className={styles.error}>{problem}</p>}
                    {message && <p role='status'>{message}</p>}
                    <div className={styles.saveBar}>
                        <button type='button' className={styles.primaryBtn} onClick={copy} disabled={busy || !block}>
                            <Copy size={16} aria-hidden='true' /> Copy
                        </button>
                        <a
                            className={styles.linkBtn}
                            href={`https://studio.youtube.com/video/${video.videoId}/edit`}
                            target='_blank'
                            rel='noreferrer'
                        >
                            Open in YouTube Studio
                        </a>
                    </div>
                </>
            )}
        </>
    );
}

export default function TimestampsAdmin() {
    const [data, setData] = useState(null);
    const [loadError, setLoadError] = useState("");
    const [videoId, setVideoId] = useState("");

    useEffect(() => {
        loadShows()
            .then((result) => {
                setData(result);
                setVideoId(result.videos[0]?.videoId ?? "");
            })
            .catch((error) => setLoadError(error.message));
    }, []);

    if (loadError) return <div className={styles.column}><p role='alert'>{loadError}</p></div>;
    if (!data) return <div className={styles.column}><p>Loading…</p></div>;

    const video = data.videos.find((item) => item.videoId === videoId);

    return (
        <div className={styles.column}>
            <div>
                <h2 className={styles.pageTitle}>Timestamps</h2>
                <p className={styles.soft}>
                    Written by Gemini from the show on YouTube, to paste into the description above the hashtags.
                </p>
            </div>
            {!data.hasKey && (
                <div className={`${styles.card} ${styles.taskCard}`}>
                    <h3 className={styles.cardTitle}>This needs a Gemini key first</h3>
                    <p>Add GEMINI_API_KEY in Netlify's environment variables, then redeploy.</p>
                </div>
            )}
            {data.hasKey && video && (
                <>
                    <FormField label='Show' htmlFor='timestamps-show' isSelect>
                        <select
                            id='timestamps-show'
                            value={videoId}
                            onChange={(event) => setVideoId(event.target.value)}
                        >
                            {data.videos.map((item) => (
                                <option key={item.videoId} value={item.videoId}>
                                    {hasTimestamps(item.description) ? "✓ " : ""}
                                    {formatDate(item.publishedAt)}: {item.title}
                                </option>
                            ))}
                        </select>
                    </FormField>
                    <ShowEditor key={videoId} video={video} />
                </>
            )}
        </div>
    );
}
