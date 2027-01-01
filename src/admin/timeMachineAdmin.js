// Reads Josh's workbook, and publishes the version that was just read.
import { adminPost } from "./adminPost";

export const checkWorkbook = () => adminPost("time-machine", { action: "check" });
export const publishWorkbook = (version) =>
    adminPost("time-machine", { action: "publish", version });

// Includes the Big Board while it's hidden from visitors.
export const loadBoard = () => adminPost("time-machine", { action: "board" });
export const setBoardPublic = (isPublic) =>
    adminPost("time-machine", { action: isPublic ? "show-board" : "hide-board" });
