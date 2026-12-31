import styles from "./Footnotes.module.css";

// Off-white strip just above the site footer for a page's fine print. Render it
// as the last thing on the page, after the page's own wrapper. Takes a list of
// notes, numbered in order, and renders nothing when there are none.
export default function Footnotes({ notes = [] }) {
    if (notes.length === 0) return null;

    return (
        <aside className={styles.footnotes} aria-label='Footnotes'>
            <ol className={`container-fluid ${styles.list}`}>
                {notes.map((note, index) => (
                    <li
                        key={index}
                        id={`footnote-${index + 1}`}
                        className={styles.note}
                    >
                        <span className={styles.marker} aria-hidden='true'>
                            {index + 1}
                        </span>
                        <p>{note}</p>
                    </li>
                ))}
            </ol>
        </aside>
    );
}

// The small number in the page content that points to a note.
export function FootnoteRef({ number }) {
    return (
        <sup className={styles.ref}>
            <a href={`#footnote-${number}`} aria-label={`Footnote ${number}`}>
                {number}
            </a>
        </sup>
    );
}
