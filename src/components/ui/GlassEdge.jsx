import styles from "./GlassEdge.module.css";

// The lit rim of a glass panel: some parts bright, others faint. Put it first
// inside a positioned parent with the same corner radius. It's for the one
// thing on a page that should stand out, so use it sparingly. Dark mode only,
// unless always is set.
export default function GlassEdge({ always = false }) {
    return (
        <span
            className={`${styles.edge} ${always ? "" : styles.darkOnly}`}
            aria-hidden='true'
        />
    );
}
