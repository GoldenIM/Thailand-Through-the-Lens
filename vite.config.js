import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` emits one self-contained dist/index.html that opens by double-click.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  server: { port: 5173, watch: { ignored: ['**/references/**'] } },
  optimizeDeps: { entries: ['index.html'] }, // references/ holds its own html pages
  build: { chunkSizeWarningLimit: 4000 },
});
