import { adminPost } from "./adminPost";

export const refreshEpisodes = () => adminPost("youtube", { action: "refresh" });
