import {createClient, FileStat} from 'webdav';
import {IWebDAVClient, WebDAVServer} from './types';
import {Platform, requestUrl, SecretStorage} from 'obsidian';
import {i18n} from "./i18n";

// Injected by build.mjs as a lazily evaluated desktop-only WebDAV bundle.
declare const __createDesktopWebDAVClient: typeof createClient;

/**
 * WebDAV 客户端实现类
 * 负责与 WebDAV 服务器建立连接并执行文件操作
 */
export class WebDAVClient implements IWebDAVClient {
    /** WebDAV 客户端实例 */
    private client: ReturnType<typeof createClient> | null = null;
    private secretStorage: SecretStorage;
    private mobileAuthorization: string | null = null;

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
            if (Platform.isMobile) {
                this.mobileAuthorization = this.createBasicAuthorization(username, password);
                await this.getDirectoryContents('/');
                return true;
            }

            // 创建 WebDAV 客户端实例
            const clientFactory = Platform.isMobile ? createClient : __createDesktopWebDAVClient;
            this.client = clientFactory(url, {username, password,});

            // 测试连接：尝试获取根目录内容
            await this.client.getDirectoryContents('/');
            return true;
        } catch {
            // 连接失败，重置客户端实例
            this.client = null;
            this.mobileAuthorization = null;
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
        if (Platform.isMobile) {
            const response = await this.mobileRequest(path, 'PROPFIND', {
                Depth: '1',
                'Content-Type': 'application/xml; charset=utf-8',
            }, '<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/><d:getcontentlength/><d:getlastmodified/><d:getetag/><d:getcontenttype/></d:prop></d:propfind>');
            return this.parseMobileDirectoryResponse(response.text, path);
        }

        if (!this.client) {
            throw new Error(i18n.t.webdavClient.webdavClientNotInitialized);
        }

        // 获取目录内容，处理不同的返回格式
        const result = await this.client.getDirectoryContents(path);

        // 根据返回类型处理结果（数组或对象包装的数组）
        let files: FileStat[];
        if (Array.isArray(result)) {
            files = result;
        } else {
            files = (result as { data: FileStat[] }).data;
        }

        // 修复文件类型：根据文件特征判断是否为文件
        const fixedFiles = files.map(file => {
            // 检查是否是目录
            const isDirectory = file.type === 'directory';
            // 检查大小是否大于0（通常文件有大小，目录大小为0）
            const hasSize = file.size > 0;
            
            // 如果有大小，且被标记为目录，强制修改为文件类型
            // 注意：不根据扩展名判断，因为目录也可能包含点号
            if (hasSize && isDirectory) {
                return {
                    ...file,
                    type: 'file' as const
                };
            }
            return file;
        });

        return fixedFiles;
    }

    /**
     * 获取指定文件的二进制内容
     * @param filePath - 文件路径
     * @returns 文件的 ArrayBuffer 数据
     * @throws 当客户端未初始化或获取文件内容失败时抛出错误
     */
    async getFileContents(filePath: string): Promise<ArrayBuffer> {
        if (Platform.isMobile) {
            const response = await this.mobileRequest(filePath, 'GET');
            return response.arrayBuffer;
        }

        if (!this.client) {
            throw new Error(i18n.t.webdavClient.webdavClientNotInitialized);
        }

        try {
            // 以二进制格式获取文件内容
            return await this.client.getFileContents(filePath, {format: 'binary', details: false}) as ArrayBuffer;
        } catch {
            throw new Error(i18n.t.webdavClient.failedToGetFileContents);
        }
    }

    /**
     * 删除远程文件或目录（WebDAV DELETE）
     */
    async deleteFile(remotePath: string): Promise<void> {
        if (Platform.isMobile) {
            await this.mobileRequest(remotePath, 'DELETE');
            return;
        }

        if (!this.client) {
            throw new Error(i18n.t.webdavClient.webdavClientNotInitialized);
        }
        await this.client.deleteFile(remotePath);
    }

    /**
     * 上传文件到WebDAV服务器
     */
    async uploadFile(remotePath: string, content: ArrayBuffer): Promise<void> {
        if (Platform.isMobile) {
            await this.mobileRequest(remotePath, 'PUT', {'Content-Type': 'application/octet-stream'}, content);
            return;
        }

        if (!this.client) {
            throw new Error(i18n.t.webdavClient.webdavClientNotInitialized);
        }
        await this.client.putFileContents(remotePath, content);
    }

    /**
     * 检查WebDAV写入权限
     */
    async checkWritePermission(path: string = '/'): Promise<boolean> {
        if (Platform.isMobile) {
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

        if (!this.client) {
            return false;
        }
        try {
            // 尝试在指定目录创建临时文件来测试写入权限
            const testFileName = '.webdav_write_test_' + Date.now();
            const testPath = path === '/' ? `/${testFileName}` : `${path}/${testFileName}`;
            const testContent = new ArrayBuffer(1);
            await this.client.putFileContents(testPath, testContent);
            await this.client.deleteFile(testPath);
            return true;
        } catch {
            return false;
        }
    }

    /**
     * 创建远程目录
     */
    async createDirectory(remotePath: string): Promise<void> {
        if (Platform.isMobile) {
            await this.mobileRequest(remotePath, 'MKCOL');
            return;
        }

        if (!this.client) {
            throw new Error(i18n.t.webdavClient.webdavClientNotInitialized);
        }
        await this.client.createDirectory(remotePath);
    }

    /**
     * 重命名远程文件或目录
     */
    async renameFile(oldPath: string, newPath: string): Promise<void> {
        if (Platform.isMobile) {
            await this.mobileRequest(oldPath, 'MOVE', {
                Destination: this.getMobileUrl(newPath),
                Overwrite: 'T',
            });
            return;
        }

        if (!this.client) {
            throw new Error(i18n.t.webdavClient.webdavClientNotInitialized);
        }
        await this.client.moveFile(oldPath, newPath);
    }

    private createBasicAuthorization(username: string, password: string): string {
        const bytes = new TextEncoder().encode(`${username}:${password}`);
        let binary = '';
        bytes.forEach(byte => binary += String.fromCharCode(byte));
        return `Basic ${btoa(binary)}`;
    }

    private async mobileRequest(
        remotePath: string,
        method: string,
        headers: Record<string, string> = {},
        body?: string | ArrayBuffer,
    ) {
        if (!this.mobileAuthorization) {
            throw new Error(i18n.t.webdavClient.webdavClientNotInitialized);
        }

        const response = await requestUrl({
            url: this.getMobileUrl(remotePath),
            method,
            headers: {Authorization: this.mobileAuthorization, ...headers},
            body,
            throw: false,
        });

        if (response.status >= 400) {
            throw new Error(`WebDAV ${method} failed: HTTP ${response.status}`);
        }
        return response;
    }

    private getMobileUrl(remotePath: string): string {
        const url = new URL(this.server.url);
        const basePath = url.pathname.replace(/\/+$/, '');
        const normalizedPath = remotePath.startsWith('/') ? remotePath : `/${remotePath}`;
        const encodedPath = normalizedPath.split('/').map((part, index) =>
            index === 0 ? '' : encodeURIComponent(part)
        ).join('/');
        url.pathname = `${basePath}${encodedPath}` || '/';
        return url.toString();
    }

    private parseMobileDirectoryResponse(xml: string, requestedPath: string): FileStat[] {
        const document = new DOMParser().parseFromString(xml, 'application/xml');
        if (document.querySelector('parsererror')) {
            throw new Error('WebDAV returned invalid directory XML');
        }

        const baseUrl = new URL(this.server.url);
        const basePath = baseUrl.pathname.replace(/\/+$/, '');
        const requestedPathname = new URL(this.getMobileUrl(requestedPath)).pathname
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
