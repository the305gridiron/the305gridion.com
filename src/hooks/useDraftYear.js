import { useSearchParams } from "react-router-dom";
import { DEFAULT_DRAFT_YEAR, DRAFT_YEARS } from "@/constants/draftYears";

// Reads the selected draft year from ?year=, so each year can be linked to
// directly. Anything missing or unknown falls back to the default year.
export const useDraftYear = () => {
    const [searchParams] = useSearchParams();
    const requestedYear = Number(searchParams.get("year"));

    return DRAFT_YEARS.includes(requestedYear)
        ? requestedYear
        : DEFAULT_DRAFT_YEAR;
};
