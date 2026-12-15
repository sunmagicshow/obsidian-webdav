// build.mjs
/* global console */
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'fs';

// Build a Node transport for desktop and embed it lazily in the single plugin
// bundle. Obsidian Mobile only executes the browser transport; no extra release
// asset is needed.
const desktopBundle = await build({
  stdin: {
    contents: "export { createClient } from 'webdav';",
    resolveDir: process.cwd(),
    sourcefile: 'desktop-webdav-entry.ts',
    loader: 'ts',
  },
  bundle: true,
  write: false,
  platform: 'node',
  target: 'node16',
  format: 'iife',
  globalName: '__webdavNode',
  minify: false,
  legalComments: 'none',
});

const lazyDesktopTransport = `
let __webdavNodeCreateClient;
function __createDesktopWebDAVClient(...args) {
  if (!__webdavNodeCreateClient) {
    const process = globalThis.process;
    ${desktopBundle.outputFiles[0].text}
    __webdavNodeCreateClient = __webdavNode.createClient;
  }
  return __webdavNodeCreateClient(...args);
}
`;

// 构建主文件
await build({
  entryPoints: ['src/main.ts'],
  bundle: true,
  outfile: 'dist/main.js',
  // Use webdav's browser entry point so the bundle relies on web APIs rather
  // than Node.js modules, which are unavailable in Obsidian Mobile.
  platform: 'browser',
  target: 'es2020',
  external: ['obsidian'],
  // The browser build of webdav includes a path shim that only needs cwd when
  // resolving an empty path; provide a local shim instead of Node's process.
  banner: {js: `const process = {cwd: () => "/"};\n${lazyDesktopTransport}`},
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
