import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const ENCRYPTION_KEY = process.env.QR_ENCRYPTION_KEY || '7a4b8c9d0e1f2a3b4c5d6e7f8a9b0c1d'; // 32 characters
const ENCRYPTION_IV = process.env.QR_ENCRYPTION_IV || '1a2b3c4d5e6f7a8b'; // 16 characters

export function encryptToken(payload: any): string {
  const text = JSON.stringify(payload);
  const cipher = crypto.createCipheriv(
    'aes-256-cbc', 
    Buffer.from(ENCRYPTION_KEY), 
    Buffer.from(ENCRYPTION_IV)
  );
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return encrypted;
}

export function decryptToken(encryptedHex: string): any {
  try {
    const decipher = crypto.createDecipheriv(
      'aes-256-cbc', 
      Buffer.from(ENCRYPTION_KEY), 
      Buffer.from(ENCRYPTION_IV)
    );
    let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return JSON.parse(decrypted);
  } catch (error) {
    console.error('[Crypto Utility] Decryption failed:', error);
    return null;
  }
}
