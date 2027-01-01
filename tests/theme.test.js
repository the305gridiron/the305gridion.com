import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveTheme } from "../src/utils/theme.js";

test("a saved choice beats the device setting", () => {
    assert.equal(resolveTheme("light", true), "light");
    assert.equal(resolveTheme("dark", false), "dark");
});

test("follows the device when nothing valid is saved", () => {
    assert.equal(resolveTheme(null, true), "dark");
    assert.equal(resolveTheme(null, false), "light");
    assert.equal(resolveTheme("blue", true), "dark");
});
