import { adminPost } from "./adminPost";

const post = (body) => adminPost("timestamps", body);

export const startTimestamps = () => post({ action: "start" });
export const connectYouTube = () => post({ action: "connect" });
export const writeTimestamps = (videoId, transcript) => post({ action: "write", videoId, transcript });
export const saveTimestamps = (videoId, text, description) =>
    post({ action: "save", videoId, text, description });
export const undoTimestamps = (videoId) => post({ action: "undo", videoId });
