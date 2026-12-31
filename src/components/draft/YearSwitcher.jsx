import { Link } from "react-router-dom";
import { DRAFT_YEARS } from "@/constants/draftYears";
import styles from "./YearSwitcher.module.css";

export default function YearSwitcher({ year }) {
    return (
        <nav className={styles.yearSwitcher} aria-label='Draft year'>
            {DRAFT_YEARS.map((option) => (
                <Link
                    to={{ search: `?year=${option}` }}
                    key={option}
                    className={`${styles.year} ${option === year ? styles.active : ""}`}
                    aria-current={option === year ? "page" : undefined}
                >
                    {option}
                </Link>
            ))}
        </nav>
    );
}
