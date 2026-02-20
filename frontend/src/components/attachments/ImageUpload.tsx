import { useState, useRef } from 'react';
import { compressImage, validateImageFile, createImagePreview, revokeImagePreview } from '../../services/imageService';
import { encrypt } from '../../services/cryptoService';
import axios from 'axios';
import './ImageUpload.css';

interface ImageUploadProps {
  entryId: string;
  encryptionPassword: string;
  onUploadComplete?: (attachmentId: string) => void;
  onError?: (error: string) => void;
}

export function ImageUpload({ entryId, encryptionPassword, onUploadComplete, onError }: ImageUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file
    const validation = validateImageFile(file);
    if (!validation.valid) {
      onError?.(validation.error || 'Invalid file');
      return;
    }

    // Create preview
    try {
      const previewUrl = await createImagePreview(file);
      setPreview(previewUrl);
      setPreviewFile(file);
    } catch {
      onError?.('Failed to create preview');
    }
  };

  const handleUpload = async () => {
    if (!previewFile) return;

    setUploading(true);

    try {
      // Compress image
      const compressed = await compressImage(previewFile);

      // Encrypt image blob
      const arrayBuffer = await compressed.arrayBuffer();
      const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));
      const encrypted = await encrypt(base64, encryptionPassword);

      // Upload encrypted blob
      const formData = new FormData();
      const encryptedBlob = new Blob([encrypted.ciphertext], { type: 'application/octet-stream' });
      formData.append('encryptedBlob', encryptedBlob);
      formData.append('entryId', entryId);
      formData.append('mimeType', previewFile.type);
      formData.append('size', encrypted.ciphertext.length.toString());

      const tokens = JSON.parse(localStorage.getItem('authTokens') || '{}');
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL || '/api'}/attachments`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${tokens.token}`,
            'Content-Type': 'multipart/form-data',
          },
        }
      );

      // Clean up preview
      if (preview) {
        revokeImagePreview(preview);
      }

      setPreview(null);
      setPreviewFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      onUploadComplete?.(response.data.id);
    } catch (err: unknown) {
      const error = err as Error & { response?: { data?: { error?: string } } };
      onError?.(error.response?.data?.error || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleCancel = () => {
    if (preview) {
      revokeImagePreview(preview);
    }
    setPreview(null);
    setPreviewFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="image-upload">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        onChange={handleFileSelect}
        className="file-input"
        aria-label="Upload image"
      />

      {preview && (
        <div className="image-preview-container">
          <img src={preview} alt="Preview" className="image-preview" />
          <div className="preview-actions">
            <button onClick={handleUpload} disabled={uploading} className="upload-button">
              {uploading ? 'Uploading...' : 'Upload'}
            </button>
            <button onClick={handleCancel} disabled={uploading} className="cancel-button">
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
