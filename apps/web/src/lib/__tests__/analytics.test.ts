import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { publicAddress } from "../analytics";

const ga = vi.hoisted(() => ({ initialize: vi.fn(), send: vi.fn(), event: vi.fn() }));
vi.mock("react-ga4", () => ({ default: ga }));

describe("publicAddress", () => {
    it.each([
        ["/?data=eyJjYXNoIjoxfQ%3D%3D", "/"],
        ["/?data=abc&utm_source=chatgpt&utm_medium=widget", "/?utm_source=chatgpt&utm_medium=widget"],
        ["/?utm_source=chatgpt&data=abc", "/?utm_source=chatgpt"],
        ["https://zakatflow.org/?data=abc#top", "https://zakatflow.org/"],
        ["https://zakatflow.org/?data=1&utm_source=claude#data=abc%3D", "https://zakatflow.org/?utm_source=claude"],
        ["/about?step=2", "/about"],
        ["/methodology?methodology=hanafi&compare=shafii", "/methodology"],
        ["/zmcs?preset=maliki#presets", "/zmcs"],
        ["https://zakatflow.org/shared/2b1c-4#c2VjcmV0", "https://zakatflow.org/shared"],
        ["/share", "/share"],
    ])("cleans %s", (url, expected) => {
        expect(publicAddress(url)).toBe(expected);
    });
});

describe("what Google Analytics gets", () => {
    beforeEach(() => {
        vi.resetModules();
        vi.stubEnv("PROD", true);
        vi.stubEnv("VITE_GOOGLE_ANALYTICS_ID", "G-TEST");
    });
    afterEach(() => vi.unstubAllEnvs());

    it("has neither the method in the address nor the one in the page's title", async () => {
        window.history.replaceState(null, "", "/?methodology=hanafi&utm_source=claude#data=abc");
        document.title = "Calculate Zakat (Hanafi) - ZakatFlow";
        const { initAnalytics, trackPageView } = await import("../analytics");
        initAnalytics();
        trackPageView("/methodology?methodology=hanafi");
        const { origin } = window.location;
        expect(ga.initialize).toHaveBeenCalledWith("G-TEST", { gtagOptions: { page_location: `${origin}/?utm_source=claude`, page_title: "ZakatFlow" } });
        expect(ga.send).toHaveBeenCalledWith({ hitType: "pageview", page: "/methodology", location: `${origin}/methodology`, title: "ZakatFlow" });
    });
});
