import { describe, expect, it } from "vitest";
import { withoutReportData } from "../analytics";

describe("withoutReportData", () => {
    it.each([
        ["/?data=eyJjYXNoIjoxfQ%3D%3D", "/"],
        ["/?data=abc&utm_source=chatgpt&utm_medium=widget", "/?utm_source=chatgpt&utm_medium=widget"],
        ["/?utm_source=chatgpt&data=abc", "/?utm_source=chatgpt"],
        ["/?a=1&data=abc&b=2#top", "/?a=1&b=2#top"],
        ["https://zakatflow.org/?data=abc#top", "https://zakatflow.org/#top"],
        ["/about?step=2", "/about?step=2"],
    ])("cleans %s", (url, expected) => {
        expect(withoutReportData(url)).toBe(expected);
    });
});
