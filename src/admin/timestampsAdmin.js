import { adminPost } from "./adminPost";

export const loadShows = () => adminPost("timestamps", {});
export const writeTimestamps = (videoId, transcript) =>
    adminPost("/api/write-timestamps", { videoId, transcript });
