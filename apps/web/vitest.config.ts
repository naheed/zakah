
import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
    test: {
        globals: true,
        environment: 'jsdom',
        setupFiles: [],
        include: [
            'src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}',
            'tests/integration/**/*.{test,spec}.{ts,tsx}',
            'tests/edge-functions/**/*.test.ts',
            'tests/database/**/*.test.ts'
        ], // Logic and integration tests within src/
        css: false, // Disable CSS processing
        alias: [
            { find: "@", replacement: path.resolve(__dirname, "./src") },
            { find: "@zakatflow/core", replacement: path.resolve(__dirname, "../../packages/core/src/index.ts") },
            // Edge functions run on Deno, which imports these by URL
            { find: /^https:\/\/deno\.land\/std@.*\/http\/server\.ts$/, replacement: path.resolve(__dirname, "./tests/edge-functions/fakes/serve.ts") },
            { find: /^https:\/\/esm\.sh\/@supabase\/supabase-js@.*$/, replacement: path.resolve(__dirname, "./tests/edge-functions/fakes/supabase.ts") },
        ],
    },
});
