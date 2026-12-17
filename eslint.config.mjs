import {defineConfig} from "eslint/config";
import typescriptParser from "@typescript-eslint/parser";
import obsidianmd from "eslint-plugin-obsidianmd";
import globals from "globals";

export default defineConfig([
    {
        ignores: [
            "node_modules/**",      // 忽略 node_modules 目录
            "dist/**",              // 忽略构建输出目录
        ]
    },
    ...obsidianmd.configs.recommended,
    {
        files: ["**/*.ts"],
        languageOptions: {
            parser: typescriptParser,
            parserOptions: {project: "./tsconfig.json"},
            globals: {
                ...globals.browser, // 注入所有浏览器全局变量 (window, document, etc.)
                activeDocument: "readonly", // 显式注入 Obsidian 特有的多窗口全局变量
                activeWindow: "readonly",
            },
        },
        rules: {
            // minAppVersion is 1.13.0: Node#instanceOf is still required for
            // cross-window checks there, even though it is deprecated in 1.16+.
            "@typescript-eslint/no-deprecated": ["warn", {
                allow: [
                    {from: "lib", name: "caretRangeFromPoint"},
                    {from: "package", package: "obsidian", name: "instanceOf"},
                    {from: "file", name: "instanceOf"}
                ]
            }]
        }
    },
]);