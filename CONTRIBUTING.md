# Contributing to WebDAV Explorer

Thank you for your interest in contributing! [中文版](CONTRIBUTING_zh.md)

## Reporting Issues

Before opening an issue, please search existing issues to avoid duplicates. When reporting a bug, include:

- Obsidian version and platform (desktop/mobile, OS)
- Plugin version (from `manifest.json`)
- WebDAV server type and version (e.g. Nextcloud, Alist, Nginx)
- Steps to reproduce, expected behavior, and actual behavior
- Relevant console logs or screenshots

## Development Setup

### Prerequisites

- [Node.js](https://nodejs.org/) 20.19+ (or 22.13+ / 24+)
- [pnpm](https://pnpm.io/) 10+

### Getting Started

```bash
# Clone the repository
git clone https://github.com/sunmagicshow/obsidian-webdav.git
cd obsidian-webdav

# Install dependencies
pnpm install

# Build the plugin (outputs to dist/)
pnpm run build

# Lint the code
pnpm run lint

# Auto-fix lint issues
pnpm run lint:fix
```

### Testing Locally in Obsidian

1. Build the plugin with `pnpm run build`.
2. Copy or symlink `dist/main.js`, `dist/manifest.json`, and `dist/styles.css` into `<your-vault>/.obsidian/plugins/webdav-explorer/`.
3. In Obsidian, go to **Settings → Community plugins**, reload plugins, and enable **WebDAV Explorer**.

After each change, run `pnpm run build` again and reload the plugin in Obsidian.

## Project Structure

```
src/
  main.ts                  Plugin entry point
  WebDAVClient.ts          WebDAV client wrapper (desktop/mobile transports)
  WebDAVFileService.ts     File operations
  WebDAVExplorerService.ts Explorer data service
  WebDAVExplorerView.ts    Explorer view UI
  WebDAVSettingTab.ts      Settings UI
  i18n.ts                  Internationalization strings
  constants.ts             Constants
  types.ts                 TypeScript types
  styles.css               Plugin styles
build.mjs                  Build script (esbuild)
manifest.json              Obsidian plugin manifest
```

## Coding Guidelines

- Use TypeScript for all new source files under `src/`.
- Follow the existing code style and naming conventions.
- Keep desktop and mobile compatibility in mind; use Obsidian's APIs where possible.
- Run `pnpm run lint` before submitting changes and ensure there are no errors.
- Update `README.md` and `README_zh.md` if you add or change user-facing features.
- Add or update i18n strings in `src/i18n.ts` for any new UI text.

## Commit Messages

Please write clear commit messages. We follow a Conventional Commits-like style with type prefixes, e.g.:

- `feat: add drag-and-drop upload`
- `fix: handle duplicate file names on upload`
- `refactor: simplify WebDAV client`
- `docs: update README`
- `ci: update release workflow`

Chinese or English descriptions are both acceptable.

## Pull Requests

1. Fork the repository and create a feature branch from `master`.
2. Make your changes, build, and lint locally.
3. Ensure your PR description explains what changed and why, and references related issues (e.g. `fix #4`).
4. Keep PRs focused; avoid unrelated changes.
5. Do not commit build artifacts (`dist/`) unless the maintainers request it.

## License

By contributing, you agree that your contributions will be licensed under the same license as this project (see [LICENSE](LICENSE)).
