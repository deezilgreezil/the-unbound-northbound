import { defineConfig } from 'vite'; import { readFileSync } from 'node:fs'; import { people } from './pak.mjs';
const v = JSON.parse(readFileSync('./package.json', 'utf8')).version;
export default defineConfig({ base: './', plugins: [people()], define: { __VER__: JSON.stringify(v) }, build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1500, modulePreload: false, rollupOptions: { output: { entryFileNames: 'assets/[name].js', chunkFileNames: 'assets/[name].js', assetFileNames: 'assets/[name][extname]' } } }, server: { hmr: false } });
