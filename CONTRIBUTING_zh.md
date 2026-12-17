# 参与贡献 WebDAV Explorer

感谢你有兴趣参与贡献！[English](CONTRIBUTING.md)

## 报告问题

提交 Issue 前请先搜索已有 Issue，避免重复。报告 Bug 时请包含：

- Obsidian 版本与平台（桌面端/移动端、操作系统）
- 插件版本（见 `manifest.json`）
- WebDAV 服务器类型与版本（如 Nextcloud、Alist、Nginx）
- 复现步骤、预期行为与实际行为
- 相关控制台日志或截图

## 开发环境搭建

### 前置要求

- [Node.js](https://nodejs.org/) 20.19+（或 22.13+ / 24+）
- [pnpm](https://pnpm.io/) 10+

### 快速开始

```bash
# 克隆仓库
git clone https://github.com/sunmagicshow/obsidian-webdav.git
cd obsidian-webdav

# 安装依赖
pnpm install

# 构建插件（输出到 dist/）
pnpm run build

# 代码检查
pnpm run lint

# 自动修复代码检查问题
pnpm run lint:fix
```

### 在 Obsidian 中本地测试

1. 运行 `pnpm run build` 构建插件。
2. 将 `dist/main.js`、`dist/manifest.json`、`dist/styles.css` 复制或软链接到 `<你的库>/.obsidian/plugins/webdav-explorer/`。
3. 在 Obsidian 中进入 **设置 → 第三方插件**，重新加载插件并启用 **WebDAV Explorer**。

每次修改后重新执行 `pnpm run build`，并在 Obsidian 中重新加载插件即可。

## 项目结构

```
src/
  main.ts                  插件入口
  WebDAVClient.ts          WebDAV 客户端封装（桌面端/移动端传输）
  WebDAVFileService.ts     文件操作
  WebDAVExplorerService.ts 文件浏览服务
  WebDAVExplorerView.ts    文件浏览视图 UI
  WebDAVSettingTab.ts      设置界面
  i18n.ts                  国际化文案
  constants.ts             常量
  types.ts                 TypeScript 类型
  styles.css               插件样式
build.mjs                  构建脚本（esbuild）
manifest.json              Obsidian 插件清单
```

## 编码规范

- `src/` 下新增源码请使用 TypeScript。
- 遵循现有代码风格与命名约定。
- 注意桌面端与移动端的兼容性，尽量使用 Obsidian 提供的 API。
- 提交前运行 `pnpm run lint`，确保没有错误。
- 新增或修改用户可见功能时，请同步更新 `README.md` 与 `README_zh.md`。
- 新增界面文案时，请在 `src/i18n.ts` 中补充对应国际化字符串。

## 提交信息规范

请编写清晰的提交信息。项目使用类似 Conventional Commits 的类型前缀，例如：

- `feat: 支持拖拽上传`
- `fix: 修复上传重名文件处理`
- `refactor: 简化 WebDAV 客户端`
- `docs: 更新 README`
- `ci: 更新发布工作流`

描述使用中文或英文均可。

## 拉取请求（Pull Request）

1. Fork 仓库，并基于 `master` 创建功能分支。
2. 在本地完成修改，并通过构建与代码检查。
3. 在 PR 描述中说明改动内容与原因，并关联相关 Issue（如 `fix #4`）。
4. 保持 PR 聚焦，避免无关改动。
5. 除非维护者要求，否则不要提交构建产物（`dist/`）。

## 许可证

参与贡献即表示你同意你的贡献使用与本项目相同的许可证（见 [LICENSE](LICENSE)）。
