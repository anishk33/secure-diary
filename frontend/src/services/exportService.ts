import { entryService } from './entryService';
import { encrypt, generateRecoveryPassphrase } from './cryptoService';
import type { Entry } from 'shared';

export interface ExportData {
  version: string;
  entries: Entry[];
  metadata: {
    exportDate: string;
    entryCount: number;
  };
}

export interface EncryptedExport {
  version: string;
  encryptedData: string; // base64 encrypted JSON
  iv: string;
  salt: string;
  metadata: {
    exportDate: string;
    entryCount: number;
  };
}

/**
 * Export all entries as encrypted JSON
 */
export async function exportEntries(password: string): Promise<EncryptedExport> {
  const result = await entryService.listEntries({ limit: 10000 });
  const entries = result.entries;

  const exportData: ExportData = {
    version: '1.0.0',
    entries,
    metadata: {
      exportDate: new Date().toISOString(),
      entryCount: entries.length,
    },
  };

  const jsonData = JSON.stringify(exportData);
  const encrypted = await encrypt(jsonData, password);

  return {
    version: '1.0.0',
    encryptedData: encrypted.ciphertext,
    iv: encrypted.iv,
    salt: encrypted.salt,
    metadata: exportData.metadata,
  };
}

/**
 * Download encrypted export as JSON file
 */
export async function downloadEncryptedExport(password: string): Promise<void> {
  const exportData = await exportEntries(password);
  const json = JSON.stringify(exportData, null, 2);
  
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `secure-diary-backup-${new Date().toISOString().split('T')[0]}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Generate and display recovery passphrase
 */
export function generateAndDisplayRecoveryPassphrase(): string {
  const passphrase = generateRecoveryPassphrase();
  
  // In a real app, you'd show this in a modal with warnings
  const message = `IMPORTANT: Save this recovery passphrase in a secure location.\n\n` +
    `Recovery Passphrase:\n${passphrase}\n\n` +
    `If you lose this passphrase, you will NOT be able to recover your encrypted data.\n` +
    `This passphrase is shown only once.`;
  
  alert(message); // In production, use a proper modal component
  
  return passphrase;
}
