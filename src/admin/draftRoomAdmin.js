import { adminPost } from "./adminPost";

const post = (body) => adminPost("draft-room", body);

export const loadDraftRoom = (year) => post({ action: "load", year });
export const saveResults = (year, { picks, savedAt }) =>
    post({ action: "results", year, picks, savedAt });
export const saveMock = (year, { savedAt, ...mock }) =>
    post({ action: "mock", year, mock, savedAt });
export const deleteMock = (year, version) => post({ action: "delete", year, version });
