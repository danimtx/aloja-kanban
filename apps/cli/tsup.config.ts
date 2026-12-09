import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  target: 'node18',
  platform: 'node',
  outDir: 'dist',
  clean: true,
  sourcemap: false,
  dts: false,
  noExternal: [
    '@aloja/shared',
    '@clack/prompts',
    '@supabase/supabase-js',
    'commander',
    'picocolors',
  ],
  banner: {
    js: "#!/usr/bin/env node\nimport { createRequire as __alojaCreateRequire } from 'node:module';\nconst require = __alojaCreateRequire(import.meta.url);",
  },
});
