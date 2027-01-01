import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import styles from "./FormField.module.css";

// A small outlined input with its label on the top border. The child is the
// input, select or textarea, and its id must match htmlFor.
// isSelect adds the arrow.
export default function FormField({ label, htmlFor, isSelect = false, className = "", children }) {
    return (
        <div className={`${styles.field} ${className}`}>
            <label className={styles.label} htmlFor={htmlFor}>
                {label}
            </label>
            {children}
            {isSelect && <KeyboardArrowDownIcon className={styles.arrow} />}
        </div>
    );
}
