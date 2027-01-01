// Reads Josh's workbook, and publishes the version that was just read.
import { adminPost } from "./adminPost";

export const checkWorkbook = () => adminPost("time-machine", { action: "check" });
export const publishWorkbook = (version) =>
    adminPost("time-machine", { action: "publish", version });
