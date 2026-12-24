import { defineConfig } from 'vite'; import { readFileSync } from 'node:fs';
const v = JSON.parse(readFileSync('./package.json', 'utf8')).version;
export default defineConfig({ base: './', define: { __VER__: JSON.stringify(v) }, build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1500, modulePreload: false }, server: { hmr: false } });
