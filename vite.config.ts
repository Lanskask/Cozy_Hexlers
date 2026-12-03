import { defineConfig } from 'vitest/config'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Single-file build: dist/index.html works by double-click (file://), no server needed.
export default defineConfig({ plugins: [viteSingleFile()], test: { include: ['tests/**/*.test.ts'] } })
