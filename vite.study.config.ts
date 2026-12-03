import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Throwaway size-study page (study.html -> dist-study/study.html). Not part of `bun run build`.
export default defineConfig({
  plugins: [viteSingleFile()],
  build: { outDir: 'dist-study', emptyOutDir: true, rollupOptions: { input: 'study.html' } },
})
