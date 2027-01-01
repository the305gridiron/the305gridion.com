import { useQuery } from "@tanstack/react-query";
import { fetchBoard, fetchProspects } from "../api";
import { FIRST_NEW_DRAFT_YEAR } from "@/constants/years";

export const useProspectsQuery = (year) => {
    return useQuery({
        queryKey: ["prospects", year ?? null],
        queryFn: () =>
            year >= FIRST_NEW_DRAFT_YEAR ? fetchBoard() : fetchProspects(year),
        staleTime: 1000 * 60 * 5,
    });
};
