import { defineConfig } from 'tsup';

// @shop/contracts ships TypeScript source, so it is bundled; runtime dependencies stay external.
export default defineConfig({
  entry: ['src/server.ts'],
  format: ['esm'],
  platform: 'node',
  target: 'node22',
  outDir: 'dist',
  clean: true,
  sourcemap: true,
  noExternal: ['@shop/contracts'],
});
