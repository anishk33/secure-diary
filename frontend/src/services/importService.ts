import { entryService } from './entryService';
import { deriveKeys, decryptWithKey, type EncryptedData } from './cryptoService';
import type { ExportData, EncryptedExport } from './exportService';

/**
 * Import entries from encrypted export file
 */
export async function importEntries(
  file: File,
  password: string,
  options: { merge?: boolean; overwrite?: boolean } = {}
): Promise<{ imported: number; errors: string[] }> {
  const { merge = false, overwrite = false } = options;
  const errors: string[] = [];

  try {
    const text = await file.text();
    const exportData: EncryptedExport = JSON.parse(text);

    // Derive key from usage password for decryption
    const { encryptionKey } = await deriveKeys(password, new Uint8Array(base64ToArrayBuffer(exportData.salt)));

    // Decrypt the data using the derived key
    // The export wrapper is encrypted.
    const exportEncryptedData: EncryptedData = {
      ciphertext: exportData.encryptedData,
      iv: exportData.iv,
      salt: exportData.salt
    };

    // We already derived the key using the salt from the export.
    // decryptWithKey doesn't use the salt field in EncryptedData object, using the key we pass.

    const decrypted = await decryptWithKey(exportEncryptedData, encryptionKey);

    const data: ExportData = JSON.parse(decrypted);

    if (data.version !== '1.0.0') {
      throw new Error(`Unsupported export version: ${data.version}`);
    }

    let imported = 0;

    for (const entry of data.entries) {
      try {
        if (overwrite) {
          // Delete existing entry if it exists
          try {
            await entryService.deleteEntry(entry.id);
          } catch {
            // Entry doesn't exist, that's fine
          }
        } else if (!merge) {
          // Check if entry exists
          const existing = await entryService.getEntry(entry.id);
          if (existing) {
            errors.push(`Entry ${entry.id} already exists (skipped)`);
            continue;
          }
        }

        // Create the entry
        // valid checks?
        await entryService.createEntry(entry.content, entry.metadata);
        imported++;
      } catch (err: unknown) {
        const error = err as Error;
        errors.push(`Failed to import entry ${entry.id}: ${error.message}`);
      }
    }

    return { imported, errors };
  } catch (err: unknown) {
    const error = err as Error;
    if (error.message.includes('Decryption failed')) {
      throw new Error('Incorrect password or corrupted export file');
    }
    throw error;
  }
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Validate export file format
 */
export function validateExportFile(file: File): { valid: boolean; error?: string } {
  if (!file.name.endsWith('.json')) {
    return { valid: false, error: 'File must be a JSON file' };
  }

  // Additional validation could check file size, etc.
  return { valid: true };
}
