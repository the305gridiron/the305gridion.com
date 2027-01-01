import { useSearchParams } from "react-router-dom";

// Filters live in the URL so any view of a page can be shared.
export const useFilterParams = () => {
    const [searchParams, setSearchParams] = useSearchParams();

    // Pass null to clear a filter back to its default.
    const setFilters = (changes) =>
        setSearchParams(
            (current) => {
                const next = new URLSearchParams(current);
                Object.entries(changes).forEach(([key, value]) =>
                    value === null ? next.delete(key) : next.set(key, value),
                );
                return next;
            },
            { replace: true },
        );

    // The selected year, or the default when it's missing or not on offer.
    const getYear = (years, defaultYear) => {
        const requested = Number(searchParams.get("year"));
        return years.includes(requested) ? requested : defaultYear;
    };

    return { searchParams, setFilters, getYear };
};
