import { useQuery } from "@tanstack/react-query";
import { fetchDraftRoom, fetchMockDrafts } from "../api";
import { DRAFT_YEARS, FIRST_NEW_DRAFT_YEAR } from "@/constants/years";

const NEW_YEARS = DRAFT_YEARS.filter((year) => year >= FIRST_NEW_DRAFT_YEAR);

export const useMockDraftsQuery = () => {
    return useQuery({
        queryKey: ["mockDrafts"],
        queryFn: async () => {
            const [older, ...newer] = await Promise.all([
                fetchMockDrafts(),
                ...NEW_YEARS.map(fetchDraftRoom),
            ]);
            return [...older, ...newer.flatMap((draft) => draft.mockPicks)];
        },
    });
};
