import { Children } from "react";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import styles from "./FilterBar.module.css";

// Sits directly under a page's Hero and holds every filter for that page.
// Renders nothing when the page has none.
function FilterBar({ children }) {
    if (Children.toArray(children).length === 0) return null;

    return (
        <section className={styles.filterBar} aria-label='Page filters'>
            <div className={styles.filters}>{children}</div>
        </section>
    );
}

// Label and spacing for a filter. Use it directly for custom controls, and
// give the control the same id.
function Field({ id, label, wide = false, children }) {
    return (
        <div className={`${styles.field} ${wide ? styles.wide : ""}`}>
            <label className={styles.label} htmlFor={id}>
                {label}
            </label>
            {children}
        </div>
    );
}

// options: [{ value, label }]
function Select({ id, label, value, options, onChange }) {
    return (
        <Field id={id} label={label}>
            <div className={styles.selectWrapper}>
                <select
                    id={id}
                    className={styles.select}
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
        </Field>
    );
}

function Year({ label = "Year", value, years, onChange }) {
    return (
        <Select
            id='filter-year'
            label={label}
            value={value}
            options={years.map((year) => ({ value: year, label: year }))}
            onChange={(year) => onChange(Number(year))}
        />
    );
}

FilterBar.Field = Field;
FilterBar.Select = Select;
FilterBar.Year = Year;

export default FilterBar;
