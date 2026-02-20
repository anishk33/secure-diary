import { describe, it, expect } from '@jest/globals';
import { encrypt, decrypt } from '../../frontend/src/services/cryptoService';

describe('Crypto Service', () => {
  const testPassword = 'test-password-123';
  const testData = 'This is a test entry';

  it('should encrypt and decrypt data correctly', async () => {
    const encrypted = await encrypt(testData, testPassword);
    expect(encrypted.ciphertext).toBeDefined();
    expect(encrypted.iv).toBeDefined();
    expect(encrypted.salt).toBeDefined();

    const decrypted = await decrypt(encrypted, testPassword);
    expect(decrypted).toBe(testData);
  });

  it('should fail to decrypt with wrong password', async () => {
    const encrypted = await encrypt(testData, testPassword);
    
    await expect(decrypt(encrypted, 'wrong-password')).rejects.toThrow();
  });

  it('should produce different ciphertext for same input', async () => {
    const encrypted1 = await encrypt(testData, testPassword);
    const encrypted2 = await encrypt(testData, testPassword);
    
    // Should be different due to random IV and salt
    expect(encrypted1.ciphertext).not.toBe(encrypted2.ciphertext);
    expect(encrypted1.iv).not.toBe(encrypted2.iv);
    expect(encrypted1.salt).not.toBe(encrypted2.salt);
  });
});
