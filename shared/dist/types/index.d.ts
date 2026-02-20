export type AccountType = 'local' | 'cloud';
export interface User {
    id: string;
    email: string;
    accountType: AccountType;
    createdAt: Date;
    updatedAt: Date;
}
export interface EntryMetadata {
    tags: string[];
    mood?: string;
    location?: string;
    wordCount: number;
    version?: number;
}
export interface Entry {
    id: string;
    content: string;
    metadata: EntryMetadata;
    createdAt: Date;
    updatedAt: Date;
    userId?: string;
}
export interface EncryptedEntry {
    id: string;
    encryptedContent: string;
    encryptedMetadata: string;
    size: number;
    createdAt: Date;
    updatedAt: Date;
}
export interface Attachment {
    id: string;
    entryId: string;
    blob: Blob;
    mimeType: string;
    size: number;
    createdAt: Date;
}
export interface EncryptedAttachment {
    id: string;
    entryId: string;
    encryptedBlob: string;
    mimeType: string;
    size: number;
    createdAt: Date;
}
export type SyncAction = 'create' | 'update' | 'delete';
export interface SyncChange {
    entryId: string;
    action: SyncAction;
    timestamp: Date;
}
export interface SyncQueueItem {
    id: string;
    entryId: string;
    action: SyncAction;
    payload: unknown;
    timestamp: Date;
}
export interface AuthTokens {
    token: string;
    refreshToken: string;
    expiresIn: number;
}
export interface SignUpRequest {
    email: string;
    password: string;
    accountType: AccountType;
}
export interface SignInRequest {
    email: string;
    password: string;
}
export interface PasswordResetRequest {
    email: string;
}
export interface PasswordResetConfirm {
    token: string;
    newPassword: string;
}
export interface PasswordlessRequest {
    email: string;
}
export interface PasswordlessVerify {
    email: string;
    code: string;
}
export interface ApiResponse<T> {
    data?: T;
    error?: string;
    message?: string;
}
export interface PaginatedResponse<T> {
    items: T[];
    total: number;
    limit: number;
    offset: number;
}
//# sourceMappingURL=index.d.ts.map