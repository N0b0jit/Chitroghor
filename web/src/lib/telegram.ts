import axios from 'axios';

export interface TelegramConfig {
    botToken: string;
    chatId: string;
}

export interface TelegramFile {
    file_id: string;
    file_unique_id: string;
    file_size?: number;
    width?: number;
    height?: number;
    mime_type?: string;
}

export interface CloudFile {
    id: string;
    type: 'photo' | 'video' | 'document';
    thumbnailUrl: string;
    fullUrl: string;
    date: number;
    fileName: string;
    size?: number;
    mimeType?: string;
    messageId: number;
}

export class TelegramService {
    private static BASE_URL = 'https://api.telegram.org/bot';

    static getConfig(): TelegramConfig | null {
        if (typeof window === 'undefined') return null;
        const botToken = localStorage.getItem('cg_bot_token');
        const chatId = localStorage.getItem('cg_chat_id');
        if (botToken && chatId) {
            return { botToken, chatId };
        }
        return null;
    }

    static setConfig(config: TelegramConfig) {
        localStorage.setItem('cg_bot_token', config.botToken);
        localStorage.setItem('cg_chat_id', config.chatId);
    }

    static async validate(token: string, chatId: string): Promise<boolean> {
        try {
            const response = await axios.get(`${this.BASE_URL}${token}/getChat`, {
                params: { chat_id: chatId }
            });
            return response.data.ok;
        } catch (error) {
            console.error('Validation failed:', error);
            return false;
        }
    }

    static async uploadFile(file: File, onProgress?: (percent: number) => void): Promise<any> {
        const config = this.getConfig();
        if (!config) throw new Error('Not configured');

        const isVideo = file.type.startsWith('video/');
        const method = isVideo ? 'sendVideo' : 'sendDocument';
        const fieldName = isVideo ? 'video' : 'document';

        const formData = new FormData();
        formData.append('chat_id', config.chatId);
        formData.append(fieldName, file);

        const response = await axios.post(
            `${this.BASE_URL}${config.botToken}/${method}`,
            formData,
            {
                onUploadProgress: (progressEvent) => {
                    if (progressEvent.total) {
                        const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                        onProgress?.(percentCompleted);
                    }
                }
            }
        );

        return response.data;
    }

    static async getCloudFiles(limit = 100, offset?: number): Promise<CloudFile[]> {
        const config = this.getConfig();
        if (!config) return [];

        try {
            // Telegram Bot API doesn't have a direct "list all files" method.
            // We rely on getUpdates or the user importing a database.
            // However, for this web version, we will check for updates or use a custom "cloud-gallery" log channel approach
            // A common way for bots to "remember" is to poll updates or for the user to send /start
            // For simplicity in this v1, we'll assume the user might provide a JSON export or we can try getUpdates

            const response = await axios.get(`${this.BASE_URL}${config.botToken}/getUpdates`, {
                params: { offset, limit }
            });

            const updates = response.data.result;
            const files: CloudFile[] = [];

            updates.forEach((update: any) => {
                const message = update.message;
                if (!message) return;

                if (message.document) {
                    files.push(this.mapDocumentToCloudFile(message.document, message));
                } else if (message.photo) {
                    files.push(this.mapPhotoToCloudFile(message.photo, message));
                } else if (message.video) {
                    files.push(this.mapVideoToCloudFile(message.video, message));
                }
            });

            return files.reverse(); // Newest first
        } catch (error) {
            console.error('Failed to fetch cloud files:', error);
            return [];
        }
    }

    private static mapDocumentToCloudFile(doc: any, msg: any): CloudFile {
        return {
            id: doc.file_id,
            type: 'document',
            thumbnailUrl: '', // Documents might not have thumbs
            fullUrl: '', // Need to fetch via getFile
            date: msg.date * 1000,
            fileName: doc.file_name || 'unnamed',
            size: doc.file_size,
            mimeType: doc.mime_type,
            messageId: msg.message_id
        };
    }

    private static mapPhotoToCloudFile(photos: any[], msg: any): CloudFile {
        const largest = photos[photos.length - 1];
        return {
            id: largest.file_id,
            type: 'photo',
            thumbnailUrl: '',
            fullUrl: '',
            date: msg.date * 1000,
            fileName: `photo_${msg.message_id}.jpg`,
            size: largest.file_size,
            mimeType: 'image/jpeg',
            messageId: msg.message_id
        };
    }

    private static mapVideoToCloudFile(video: any, msg: any): CloudFile {
        return {
            id: video.file_id,
            type: 'video',
            thumbnailUrl: '',
            fullUrl: '',
            date: msg.date * 1000,
            fileName: `video_${msg.message_id}.mp4`,
            size: video.file_size,
            mimeType: video.mime_type || 'video/mp4',
            messageId: msg.message_id
        };
    }

    static async getFileUrl(fileId: string): Promise<string> {
        const config = this.getConfig();
        if (!config) throw new Error('Not configured');

        const response = await axios.get(`${this.BASE_URL}${config.botToken}/getFile`, {
            params: { file_id: fileId }
        });

        const filePath = response.data.result.file_path;
        return `https://api.telegram.org/file/bot${config.botToken}/${filePath}`;
    }

    static async importDatabase(jsonFile: File): Promise<CloudFile[]> {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const content = e.target?.result as string;
                    const data = JSON.parse(content);

                    if (!data.remotePhotos || !Array.isArray(data.remotePhotos)) {
                        throw new Error('Invalid database format');
                    }

                    const importedFiles: CloudFile[] = data.remotePhotos.map((rp: any) => ({
                        id: rp.remoteId,
                        type: rp.isVideo ? 'video' : 'photo',
                        thumbnailUrl: '',
                        fullUrl: '',
                        date: rp.uploadedAt,
                        fileName: rp.fileName || (rp.isVideo ? `video_${rp.remoteId}.mp4` : `photo_${rp.remoteId}.jpg`),
                        size: rp.fileSize,
                        mimeType: rp.isVideo ? 'video/mp4' : 'image/jpeg',
                        messageId: rp.messageId || 0
                    }));

                    // Save to localStorage for persistence across sessions
                    const existing = JSON.parse(localStorage.getItem('cg_local_cache') || '[]');
                    const combined = [...importedFiles, ...existing.filter((f: any) => !importedFiles.some(m => m.id === f.id))];
                    localStorage.setItem('cg_local_cache', JSON.stringify(combined));

                    resolve(combined);
                } catch (err) {
                    reject(err);
                }
            };
            reader.onerror = reject;
            reader.readAsText(jsonFile);
        });
    }

    static getLocalCache(): CloudFile[] {
        if (typeof window === 'undefined') return [];
        return JSON.parse(localStorage.getItem('cg_local_cache') || '[]');
    }
}
