import { useQuery } from "@tanstack/react-query";
import { loadDraftRoom } from "@/admin/draftRoomAdmin";

// Includes unpublished mocks. Always read again when a screen opens, because
// edits have to start from what's saved now.
export const useDraftRoomAdminQuery = (year) =>
    useQuery({
        queryKey: ["draft_room_admin", year],
        queryFn: () => loadDraftRoom(year),
        staleTime: 0,
        gcTime: 0,
        retry: false,
    });
