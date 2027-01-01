import { Children } from "react";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import styles from "./FilterBar.module.css";

// Sits directly under a page's Hero and holds every filter for that page.
// Renders nothing when the page has none. Use narrow on pages whose content
// is 1100px wide, so the box lines up with it. result says what the filters
// are showing, as text or a FilterBar.Count.
function FilterBar({ narrow = false, result = null, children }) {
    if (Children.toArray(children).length === 0) return null;

    return (
        <section className={styles.filterBar} aria-label='Page filters' data-filter-bar>
            <div className={narrow ? styles.narrow : "container-fluid"}>
                <div className={styles.box}>
                    <span className={styles.edge} aria-hidden='true' />
                    {children}
                    <output className={styles.result}>{result}</output>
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

// Adds an s to unit unless there's exactly one.
function Count({ value, unit }) {
    return (
        <>
            <span className={styles.count}>{value}</span>
            {value === 1 ? unit : `${unit}s`}
        </>
    );
}

FilterBar.Count = Count;
FilterBar.Select = Select;
FilterBar.Year = Year;

export default FilterBar;
