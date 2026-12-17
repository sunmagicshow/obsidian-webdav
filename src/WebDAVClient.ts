import type {FileStat} from 'webdav';
import type {RequestUrlResponse} from 'obsidian';
import {requestUrl, SecretStorage} from 'obsidian';
import {IWebDAVClient, WebDAVServer} from './types';
import {i18n} from "./i18n";

/**
 * WebDAV 客户端实现类
 * 负责与 WebDAV 服务器建立连接并执行文件操作
 */
export class WebDAVClient implements IWebDAVClient {
    private secretStorage: SecretStorage;
    private authorization: string | null = null;

    /**
     * 构造函数
     * @param server - WebDAV 服务器配置信息
     * @param secretStorage
     */
    constructor(private server: WebDAVServer, secretStorage: SecretStorage) {
        this.secretStorage = secretStorage;
    }

    /**
     * 初始化 WebDAV 客户端连接
     * 验证服务器配置并建立连接
     * @returns 连接成功返回 true，失败返回 false
     */
    async initialize(): Promise<boolean> {
        const {url, username, secretId} = this.server;

        // 验证必要的配置参数
        if (!url || !username || !secretId) return false;
        const password = this.secretStorage.getSecret(secretId);
        if (!password) return false;
        try {
            this.authorization = this.createBasicAuthorization(username, password);
            await this.getDirectoryContents('/');
            return true;
        } catch {
            // 连接失败，重置认证信息
            this.authorization = null;
            return false;
        }
    }

    /**
     * 获取指定目录的内容列表
     * @param path - 目录路径
     * @returns 文件状态信息数组
     * @throws 当客户端未初始化时抛出错误
     */
    async getDirectoryContents(path: string): Promise<FileStat[]> {
        const response = await this.request(path, 'PROPFIND', {
            Depth: '1',
            'Content-Type': 'application/xml; charset=utf-8',
        }, '<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/><d:getcontentlength/><d:getlastmodified/><d:getetag/><d:getcontenttype/></d:prop></d:propfind>');
        return this.parseDirectoryResponse(response.text, path);
    }

    /**
     * 获取指定文件的二进制内容
     * @param filePath - 文件路径
     * @returns 文件的 ArrayBuffer 数据
     * @throws 当客户端未初始化或获取文件内容失败时抛出错误
     */
    async getFileContents(filePath: string): Promise<ArrayBuffer> {
        try {
            const response = await this.request(filePath, 'GET');
            return response.arrayBuffer;
        } catch {
            throw new Error(i18n.t.webdavClient.failedToGetFileContents);
        }
    }

    /**
     * 删除远程文件或目录（WebDAV DELETE）
     */
    async deleteFile(remotePath: string): Promise<void> {
        await this.request(remotePath, 'DELETE');
    }

    /**
     * 上传文件到WebDAV服务器
     */
    async uploadFile(remotePath: string, content: ArrayBuffer): Promise<void> {
        await this.request(remotePath, 'PUT', {'Content-Type': 'application/octet-stream'}, content);
    }

    /**
     * 检查WebDAV写入权限
     */
    async checkWritePermission(path: string = '/'): Promise<boolean> {
        const testFileName = `.webdav_write_test_${Date.now()}`;
        const testPath = path === '/' ? `/${testFileName}` : `${path}/${testFileName}`;
        try {
            await this.uploadFile(testPath, new ArrayBuffer(1));
            await this.deleteFile(testPath);
            return true;
        } catch {
            return false;
        }
    }

    /**
     * 创建远程目录
     */
    async createDirectory(remotePath: string): Promise<void> {
        await this.request(remotePath, 'MKCOL');
    }

    /**
     * 重命名远程文件或目录
     */
    async renameFile(oldPath: string, newPath: string): Promise<void> {
        await this.request(oldPath, 'MOVE', {
            Destination: this.buildRequestUrl(newPath),
            Overwrite: 'T',
        });
    }

    private createBasicAuthorization(username: string, password: string): string {
        const bytes = new TextEncoder().encode(`${username}:${password}`);
        let binary = '';
        bytes.forEach(byte => binary += String.fromCharCode(byte));
        return `Basic ${btoa(binary)}`;
    }

    private async request(
        remotePath: string,
        method: string,
        headers: Record<string, string> = {},
        body?: string | ArrayBuffer,
    ): Promise<RequestUrlResponse> {
        if (!this.authorization) {
            throw new Error(i18n.t.webdavClient.webdavClientNotInitialized);
        }

        const response = await requestUrl({
            url: this.buildRequestUrl(remotePath),
            method,
            headers: {Authorization: this.authorization, ...headers},
            body,
            throw: false,
        });

        if (response.status >= 400) {
            throw new Error(`WebDAV ${method} failed: HTTP ${response.status}`);
        }
        return response;
    }

    private buildRequestUrl(remotePath: string): string {
        const url = new URL(this.server.url);
        const basePath = url.pathname.replace(/\/+$/, '');
        const normalizedPath = remotePath.startsWith('/') ? remotePath : `/${remotePath}`;
        const encodedPath = normalizedPath.split('/').map((part, index) =>
            index === 0 ? '' : encodeURIComponent(part)
        ).join('/');
        url.pathname = `${basePath}${encodedPath}` || '/';
        return url.toString();
    }

    private parseDirectoryResponse(xml: string, requestedPath: string): FileStat[] {
        const document = new DOMParser().parseFromString(xml, 'application/xml');
        if (document.querySelector('parsererror')) {
            throw new Error('WebDAV returned invalid directory XML');
        }

        const baseUrl = new URL(this.server.url);
        const basePath = baseUrl.pathname.replace(/\/+$/, '');
        const requestedPathname = new URL(this.buildRequestUrl(requestedPath)).pathname
            .slice(basePath.length).split('/').map(part => {
                try {
                    return decodeURIComponent(part);
                } catch {
                    return part;
                }
            }).join('/').replace(/\/$/, '') || '/';
        const responseNodes = Array.from(document.getElementsByTagNameNS('DAV:', 'response'));

        return responseNodes.flatMap((responseNode): FileStat[] => {
            const href = responseNode.getElementsByTagNameNS('DAV:', 'href')[0]?.textContent?.trim();
            if (!href) return [];

            const itemUrl = new URL(href, baseUrl);
            let itemPath = itemUrl.pathname;
            if (basePath && (itemPath === basePath || itemPath.startsWith(`${basePath}/`))) {
                itemPath = itemPath.slice(basePath.length) || '/';
            }

            const decodedPath = itemPath.split('/').map(part => {
                try {
                    return decodeURIComponent(part);
                } catch {
                    return part;
                }
            }).join('/').replace(/\/{2,}/g, '/');
            if (decodedPath.replace(/\/$/, '') === requestedPathname) return [];

            const prop = responseNode.getElementsByTagNameNS('DAV:', 'prop')[0];
            if (!prop) return [];
            const textOf = (name: string): string =>
                prop.getElementsByTagNameNS('DAV:', name)[0]?.textContent?.trim() ?? '';
            const resourceType = prop.getElementsByTagNameNS('DAV:', 'resourcetype')[0];
            const isDirectory = !!resourceType?.getElementsByTagNameNS('DAV:', 'collection').length;
            const basename = decodedPath.replace(/\/$/, '').split('/').pop() ?? '';
            if (!basename) return [];

            return [{
                filename: decodedPath,
                basename,
                lastmod: textOf('getlastmodified'),
                size: Number(textOf('getcontentlength')) || 0,
                type: isDirectory ? 'directory' : 'file',
                etag: textOf('getetag') || null,
                mime: textOf('getcontenttype') || undefined,
            }];
        });
    }
}
