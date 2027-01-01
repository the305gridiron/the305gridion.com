import Autocomplete from "@mui/material/Autocomplete";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import styles from "./FilterBar.module.css";

// A type-to-search filter for long lists. Import it directly rather than from
// the layout index, so only pages that use it load the autocomplete code.
export default function FilterSearch({
    id,
    label,
    value,
    options,
    getOptionLabel,
    onChange,
}) {
    return (
        <Autocomplete
            id={id}
            className={`${styles.field} ${styles.search}`}
            options={options}
            value={value}
            onChange={(_event, next) => onChange(next)}
            getOptionLabel={getOptionLabel}
            getOptionKey={(option) => option.id}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            disableClearable
            selectOnFocus
            slotProps={{ paper: { className: styles.suggestions, elevation: 0 } }}
            renderInput={(params) => (
                <div ref={params.InputProps.ref}>
                    <label className={styles.label} {...params.InputLabelProps}>
                        {label}
                    </label>
                    <input
                        {...params.inputProps}
                        className={styles.control}
                        type='text'
                    />
                    <KeyboardArrowDownIcon className={styles.arrow} />
                </div>
            )}
        />
    );
}
