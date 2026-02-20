import AWS from 'aws-sdk';
const s3 = new AWS.S3({
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    region: process.env.AWS_REGION || 'us-east-1',
    endpoint: process.env.S3_ENDPOINT, // For MinIO or other S3-compatible storage
    s3ForcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
});
const BUCKET_NAME = process.env.S3_BUCKET_NAME || 'secure-diary-attachments';
export class StorageService {
    async uploadEncryptedBlob(encryptedBlob, entryId, attachmentId) {
        const key = `attachments/${entryId}/${attachmentId}`;
        await s3
            .putObject({
            Bucket: BUCKET_NAME,
            Key: key,
            Body: encryptedBlob,
            ContentType: 'application/octet-stream',
            ServerSideEncryption: 'AES256',
        })
            .promise();
        return key;
    }
    async getEncryptedBlob(key) {
        const result = await s3
            .getObject({
            Bucket: BUCKET_NAME,
            Key: key,
        })
            .promise();
        if (!result.Body) {
            throw new Error('Blob not found');
        }
        return Buffer.from(result.Body);
    }
    async deleteBlob(key) {
        await s3
            .deleteObject({
            Bucket: BUCKET_NAME,
            Key: key,
        })
            .promise();
    }
    async deleteBlobs(keys) {
        if (keys.length === 0)
            return;
        await s3
            .deleteObjects({
            Bucket: BUCKET_NAME,
            Delete: {
                Objects: keys.map((key) => ({ Key: key })),
            },
        })
            .promise();
    }
}
export const storageService = new StorageService();
