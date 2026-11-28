const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { ValidationError } = require('../utils/errors');


const ALLOWED_MIME_TYPES = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/heic',
    'image/jpg',
];

const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.heic'];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

class StorageService {
    constructor() {
        this.uploadDir = path.resolve(__dirname, '../../uploads/media');
        this.ensureUploadDir();
    }

    ensureUploadDir() {
        try {
            if (!fs.existsSync(this.uploadDir)) {
                fs.mkdirSync(this.uploadDir, { recursive: true });
            }
        } catch (err) { }
    }

    validateFile({ mimeType, fileSize, originalFilename }) {
        if (!mimeType || !ALLOWED_MIME_TYPES.includes(mimeType.toLowerCase())) {
            throw new ValidationError(
                `Invalid file type '${mimeType}'. Allowed formats: JPG, PNG, WEBP, HEIC.`
            );
        }

        if (fileSize && fileSize > MAX_FILE_SIZE_BYTES) {
            throw new ValidationError(
                `File exceeds maximum permitted size of 10MB (${(fileSize / (1024 * 1024)).toFixed(2)}MB uploaded).`
            );
        }

        if (originalFilename) {
            const ext = path.extname(originalFilename).toLowerCase();
            if (!ALLOWED_EXTENSIONS.includes(ext)) {
                throw new ValidationError(
                    `Invalid file extension '${ext}'. Allowed extensions: ${ALLOWED_EXTENSIONS.join(', ')}.`
                );
            }
        }
        return true;
    }

    generateKey({ organizationId, jobId, stage, originalFilename }) {
        const ext = originalFilename ? path.extname(originalFilename).toLowerCase() : '.jpg';
        const randomHex = crypto.randomBytes(8).toString('hex');
        const safeStage = (stage || 'other').toLowerCase();
        return `evidence/${organizationId}/${jobId}/${safeStage}_${Date.now()}_${randomHex}${ext}`;
    }

    async saveFile({ organizationId, jobId, stage, originalFilename, mimeType, buffer, base64Data }) {
        let fileBuffer = buffer;
        let actualSize = 0;

        if (!fileBuffer && base64Data) {
            const matches = base64Data.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
            if (matches && matches.length === 3) {
                mimeType = mimeType || matches[1];
                fileBuffer = Buffer.from(matches[2], 'base64');
            } else {
                fileBuffer = Buffer.from(base64Data, 'base64');
            }
        }

        if (!fileBuffer || fileBuffer.length === 0) {
            throw new ValidationError('No file content provided for media upload.');
        }

        actualSize = fileBuffer.length;
        this.validateFile({ mimeType, fileSize: actualSize, originalFilename });

        if (organizationId) {
            const planLimitService = require('./planLimitService');
            const newMb = actualSize / (1024 * 1024);
            await planLimitService.enforceLimit(organizationId, 'max_storage_mb', newMb);
        }

        const storageKey = this.generateKey({ organizationId, jobId, stage, originalFilename });
        const localFileName = storageKey.replace(/\//g, '_');
        const localFilePath = path.join(this.uploadDir, localFileName);

        await fs.promises.writeFile(localFilePath, fileBuffer);
        const storageUrl = `/uploads/media/${localFileName}`;
        return {
            storageKey,
            storageUrl,
            fileSize: actualSize,
            mimeType,
            originalFilename: originalFilename || `${stage}_photo.jpg`,
        };
    }

    async deleteFile(storageKey) {
        try {
            if (!storageKey) return;
            const localFileName = storageKey.replace(/\//g, '_');
            const localFilePath = path.join(this.uploadDir, localFileName);
            if (fs.existsSync(localFilePath)) {
                await fs.promises.unlink(localFilePath);
            }
        } catch (err) { }
    }
}

module.exports = new StorageService();