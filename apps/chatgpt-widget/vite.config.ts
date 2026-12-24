import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import { createRequire } from 'node:module';

// Tailwind's reset detects Safari by its Apple Pay button. The page takes no payments, and Anthropic's directory
// review rejects pages that contain payment code, so keep only the other half of that test. The page has no
// placeholders, which are all that it styles.
const APPLE_PAY_TEST = /\(not \(+-webkit-appearance:\s*-apple-pay-button\)+\s*or\s*/g;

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
                    const css = String(asset.source).replace(APPLE_PAY_TEST, '').replace(/<\/style/gi, '<\\/style');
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

// React's published builds are minified. Preact also ships its readable source, so the page uses that.
const { resolve } = createRequire(import.meta.url);
const preactRoot = path.dirname(resolve('preact/package.json'));
const preact = (entry: string) => path.join(preactRoot, entry, 'src/index.js');
// Only the repository root installs this, and the server image builds the page without it.
const testingLibrary = () => path.join(path.dirname(resolve('@testing-library/react/package.json')), 'dist/@testing-library/react.esm.js');

export default defineConfig({
    plugins: [
        react(),
        tailwindcss(),
        inlineSingleFilePlugin(),
    ],
    resolve: {
        // Order matters: the longer React paths come before 'react' and 'react-dom'.
        alias: [
            { find: '@', replacement: path.resolve(import.meta.dirname, './src') },
            { find: /^react\/jsx-(dev-)?runtime$/, replacement: preact('jsx-runtime') },
            { find: /^react-dom\/client$/, replacement: path.join(preactRoot, 'compat/client.mjs') },
            { find: /^react-dom\/test-utils$/, replacement: preact('test-utils') },
            { find: /^react(-dom)?$/, replacement: preact('compat') },
            { find: /^preact$/, replacement: path.join(preactRoot, 'src/index.js') },
            { find: /^preact\/(hooks|compat|jsx-runtime|test-utils)$/, replacement: path.join(preactRoot, '$1/src/index.js') },
        ],
    },
    css: {
        // Isolate Tailwind v4 (@tailwindcss/vite) from the repo root Tailwind v3 postcss.config.js
        postcss: {
            plugins: [],
        },
    },
    build: {
        cssCodeSplit: false,
        // Anthropic's directory review reads this page and rejects code that it cannot read.
        minify: false,
        cssMinify: false,
        modulePreload: false,
        rolldownOptions: {
            output: {
                // Preact's type comments contain import('...'), which a scanner could take for remote code.
                comments: { jsdoc: false, annotation: false, legal: true },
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
        // Its ESM build, bundled, so that its React imports use the aliases above.
        alias: process.env.VITEST ? { '@testing-library/react': testingLibrary() } : {},
        server: { deps: { inline: [/@testing-library\/react/, /node_modules\/preact\//] } },
    },
});
