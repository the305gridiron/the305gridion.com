import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import styles from "./FormField.module.css";

// A form field drawn like the filters in the FilterBar: the label sits inside
// the box, above the value. The child is the input, select or textarea, and its
// id must match htmlFor. kind: "select" adds the arrow, "text" is for a
// textarea, "score" sets the value in the headline font.
export default function FormField({ label, htmlFor, kind = "", className = "", children }) {
    return (
        <div className={`${styles.field} ${styles[kind] ?? ""} ${className}`}>
            <label className={styles.label} htmlFor={htmlFor}>
                {label}
            </label>
            {children}
            {kind === "select" && <KeyboardArrowDownIcon className={styles.arrow} />}
        </div>
    );
}
