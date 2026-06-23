import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const ENCRYPTION_KEY_RAW = process.env.QR_ENCRYPTION_KEY || 'gntv_fallback_super_secure_key_1234567890';
// Generate a 32-byte key from the configured key using SHA-256
const ENCRYPTION_KEY = crypto.createHash('sha256').update(ENCRYPTION_KEY_RAW).digest();
const IV_LENGTH = 16; // For AES, this is always 16

/**
 * Encrypts a text payload using AES-256-CBC
 */
export function encrypt(text: string): string {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-cbc', ENCRYPTION_KEY, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return iv.toString('hex') + ':' + encrypted;
}

/**
 * Decrypts a ciphertext using AES-256-CBC
 */
export function decrypt(text: string): string {
  const parts = text.split(':');
  if (parts.length !== 2) {
    throw new Error('Invalid token structure');
  }
  const iv = Buffer.from(parts[0], 'hex');
  const encryptedText = parts[1];
  const decipher = crypto.createDecipheriv('aes-256-cbc', ENCRYPTION_KEY, iv);
  const decrypted = decipher.update(encryptedText, 'hex', 'utf8') + decipher.final('utf8');
  return decrypted;
}

/**
 * Generates an encrypted QR identity payload for an employee
 */
export function encryptQR(employeeId: string): string {
  const payload = JSON.stringify({
    type: 'EMPLOYEE',
    employeeId,
    createdAt: Date.now()
  });
  return encrypt(payload);
}

/**
 * Decrypts and parses an employee QR identity payload
 */
export function decryptQR(encryptedToken: string): { employeeId: string; createdAt: number } {
  const decrypted = decrypt(encryptedToken);
  const data = JSON.parse(decrypted);
  if (data.type !== 'EMPLOYEE' || !data.employeeId || !data.createdAt) {
    throw new Error('Invalid employee QR badge data');
  }
  return {
    employeeId: data.employeeId,
    createdAt: data.createdAt
  };
}

/**
 * Generates an encrypted temporary QR pass payload for a visitor
 */
export function encryptVisitorPass(visitorId: number): string {
  const payload = JSON.stringify({
    type: 'VISITOR',
    visitorId,
    createdAt: Date.now(),
    expiresAt: Date.now() + 24 * 60 * 60 * 1000 // Valid for 24 hours
  });
  return encrypt(payload);
}

/**
 * Decrypts and parses a visitor QR pass payload
 */
export function decryptVisitorPass(encryptedToken: string): { visitorId: number; expiresAt: number } {
  const decrypted = decrypt(encryptedToken);
  const data = JSON.parse(decrypted);
  if (data.type !== 'VISITOR' || !data.visitorId || !data.expiresAt) {
    throw new Error('Invalid visitor QR pass data');
  }
  return {
    visitorId: data.visitorId,
    expiresAt: data.expiresAt
  };
}
