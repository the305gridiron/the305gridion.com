import { useQuery } from "@tanstack/react-query";
import { fetchYoutubeVideos } from "@/services/YoutubeService";

export const useEpisodesQuery = () => {
    return useQuery({
        queryKey: ["episodes"],
        queryFn: async () => {
            const data = await fetchYoutubeVideos();
            // The service returns an empty list on failure; don't cache that.
            if (!data.videos?.length) throw new Error("No episodes returned");
            return data;
        },
        retry: 1,
        staleTime: 1000 * 60 * 5,
    });
};
