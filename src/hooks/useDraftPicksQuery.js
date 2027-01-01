import { useQuery } from "@tanstack/react-query";
import { fetchDraftPicks, fetchDraftRoom } from "../api";
import { FIRST_NEW_DRAFT_YEAR } from "@/constants/years";

export const useDraftPicksQuery = (year) => {
    return useQuery({
        queryKey: ["draftPicks", year ?? null],
        queryFn: async () =>
            year >= FIRST_NEW_DRAFT_YEAR
                ? (await fetchDraftRoom(year)).picks
                : fetchDraftPicks(year),
        staleTime: 1000 * 60 * 5,
    });
};
