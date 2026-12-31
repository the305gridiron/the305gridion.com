import { Children } from "react";
import styles from "./Footnotes.module.css";

// Off-white strip just above the site footer for a page's fine print. Render it
// as the last thing on the page, after the page's own wrapper. Takes any
// content, and renders nothing when there is none.
export default function Footnotes({ children }) {
    if (Children.toArray(children).length === 0) return null;

    return (
        <aside className={styles.footnotes} aria-label='Footnotes'>
            <div className={styles.inner}>{children}</div>
        </aside>
    );
}
