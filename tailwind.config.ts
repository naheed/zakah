import type { Config } from "tailwindcss";
import web from "./apps/web/tailwind.config";

// Lovable builds the published site from this folder. The design itself is in apps/web/tailwind.config.ts.
export default {
	...web,
	content: ["./apps/web/src/**/*.{ts,tsx}"],
} satisfies Config;
