import { Children } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import { GlassEdge } from "@/components/ui";
import styles from "./FilterBar.module.css";

// Sits directly under a page's Hero and holds every filter for that page.
// Renders nothing when the page has none. Use narrow on pages whose content
// is 1100px wide, so the box lines up with it.
// stats: [{ label, value, wide }], the numbers behind the current filters.
// Mark a long value, such as a name, as wide. status is shown when there are
// no stats, such as "Coming soon".
// action: { label, value, to }, a link to another page, as the bar's last section.
function FilterBar({ narrow = false, stats = [], status = "", action, children }) {
    const filterCount = Children.toArray(children).length;
    if (filterCount === 0) return null;

    const isSplit = filterCount === 1 && stats.length > 0;

    return (
        <section className={styles.filterBar} aria-label='Page filters' data-filter-bar>
            <div className={narrow ? styles.narrow : "container-fluid"}>
                <div className={`${styles.box} ${isSplit ? styles.split : ""}`}>
                    <GlassEdge always />
                    {children}
                    {stats.length > 0 ? (
                        <dl className={styles.stats} aria-live='polite'>
                            {stats.map(({ label, value, wide }) => (
                                <div
                                    key={label}
                                    className={`${styles.stat} ${wide ? styles.wide : ""}`}
                                >
                                    <dt>{label}</dt>
                                    <dd>{value}</dd>
                                </div>
                            ))}
                        </dl>
                    ) : (
                        status && <p className={styles.status}>{status}</p>
                    )}
                    {action && (
                        <Link className={styles.action} to={action.to}>
                            <span className={styles.actionLabel}>{action.label}</span>
                            <span className={styles.actionValue}>
                                {action.value} <ChevronRight size={18} aria-hidden='true' />
                            </span>
                        </Link>
                    )}
                </div>
            </div>
        </section>
    );
}

// options: [{ value, label }]
function Select({ id, label, value, options, onChange, className = "" }) {
    return (
        <div className={`${styles.field} ${className}`}>
            <label className={styles.label} htmlFor={id}>
                {label}
            </label>
            <select
                id={id}
                className={styles.control}
                value={value}
                onChange={(event) => onChange(event.target.value)}
            >
                {options.map((option) => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
            <KeyboardArrowDownIcon className={styles.arrow} />
        </div>
    );
}

function Year({ label = "Year", value, years, onChange }) {
    return (
        <Select
            id='filter-year'
            className={styles.year}
            label={label}
            value={value}
            options={years.map((year) => ({ value: year, label: year }))}
            onChange={(year) => onChange(Number(year))}
        />
    );
}

FilterBar.Select = Select;
FilterBar.Year = Year;

export default FilterBar;
