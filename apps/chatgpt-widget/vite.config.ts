import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

/**
 * Inlines bundled JS and CSS into dist/index.html so the MCP server can
 * serve the widget as a single self-contained text/html;profile=mcp-app resource.
 */
function inlineSingleFilePlugin(): Plugin {
    return {
        name: 'inline-single-file',
        apply: 'build',
        enforce: 'post',
        generateBundle(_options, bundle) {
            const htmlItem = bundle['index.html'];
            if (!htmlItem || htmlItem.type !== 'asset') return;

            let html = String(htmlItem.source);

            // Inline <script type="module" src="..."></script>
            html = html.replace(
                /<script\b[^>]*type="module"[^>]*src="([^"]+)"[^>]*><\/script>/gi,
                (fullTag, rawSrc: string) => {
                    const key = rawSrc.replace(/^\.?\//, '');
                    const chunk = bundle[key];
                    if (!chunk || chunk.type !== 'chunk') return fullTag;
                    const safeCode = chunk.code.replace(/<\/script/gi, '<\\/script');
                    delete bundle[key];
                    return `<script type="module">${safeCode}</script>`;
                }
            );

            // Inline <link rel="stylesheet" href="...">
            html = html.replace(
                /<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*\/?>/gi,
                (fullTag, rawHref: string) => {
                    const key = rawHref.replace(/^\.?\//, '');
                    const asset = bundle[key];
                    if (!asset || asset.type !== 'asset') return fullTag;
                    const css = String(asset.source).replace(/<\/style/gi, '<\\/style');
                    delete bundle[key];
                    return `<style>${css}</style>`;
                }
            );

            // Remove stale modulepreload tags for inlined chunks
            html = html.replace(/<link\b[^>]*rel="modulepreload"[^>]*\/?>\s*/gi, '');

            htmlItem.source = html;
        },
    };
}

export default defineConfig({
    plugins: [
        react(),
        tailwindcss(),
        inlineSingleFilePlugin(),
    ],
    resolve: {
        alias: {
            '@': path.resolve(import.meta.dirname, './src'),
        },
    },
    css: {
        // Isolate Tailwind v4 (@tailwindcss/vite) from the repo root Tailwind v3 postcss.config.js
        postcss: {
            plugins: [],
        },
    },
    build: {
        cssCodeSplit: false,
        rolldownOptions: {
            // The SDK debug transport prints complete tool payloads, including report URLs.
            treeshake: { manualPureFunctions: ['console.debug'] },
            output: {
                manualChunks: undefined,
            },
        },
        // Inline assets under 100KB (most widget assets)
        assetsInlineLimit: 102400,
        // Output to dist/index.html for the MCP server to read
        outDir: 'dist',
    },
    test: {
        environment: 'jsdom',
        include: ['src/**/*.test.{ts,tsx}'],
    },
});
