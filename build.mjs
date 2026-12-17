// build.mjs
/* global console */
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'fs';

// 构建主文件
await build({
  entryPoints: ['src/main.ts'],
  bundle: true,
  outfile: 'dist/main.js',
  // Use web APIs only: Obsidian Mobile and Obsidian Desktop both run the same
  // browser bundle, and network requests go through Obsidian's requestUrl API.
  platform: 'browser',
  target: 'es2020',
  external: ['obsidian'],
  format: 'cjs',
  minify: false,
  sourcemap: false,
  treeShaking: true,
  legalComments: 'none',
});

// 复制文件
try {
    const Content_styles = readFileSync('src/styles.css', 'utf8');
    const Content_manifest = readFileSync('manifest.json', 'utf8');
    writeFileSync('dist/styles.css', Content_styles);
    writeFileSync('dist/manifest.json', Content_manifest);
    console.log('✅ 文件复制成功');
} catch {
    console.log('❌ 文件复制失败:');
}
