/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

/**
 * Encryption of reports in the browser, with AES-GCM from the Web Crypto API
 */

const SYMMETRIC_ALGORITHM = 'AES-GCM';
const KEY_LENGTH = 256;

// IndexedDB database name and store
const DB_NAME = 'zakat-encryption-keys';
const STORE_NAME = 'keys';
const SYMMETRIC_KEY_ID = 'symmetric-key';

/**
 * Open IndexedDB connection
 */
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
  });
}

/**
 * Store a value in IndexedDB
 */
async function storeInDB(id: string, value: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.put({ id, value });
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
    
    tx.oncomplete = () => db.close();
  });
}

/**
 * Retrieve a value from IndexedDB
 */
async function getFromDB(id: string): Promise<string | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(id);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result?.value ?? null);
    
    tx.oncomplete = () => db.close();
  });
}

// ============ SYMMETRIC ENCRYPTION (for user's own data) ============

/**
 * Generate a new AES-GCM symmetric key
 */
export async function generateSymmetricKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey(
    {
      name: SYMMETRIC_ALGORITHM,
      length: KEY_LENGTH,
    },
    true, // extractable for export/import
    ['encrypt', 'decrypt']
  );
}

/**
 * Export symmetric key to base64 for storage
 */
export async function exportSymmetricKey(key: CryptoKey): Promise<string> {
  const exported = await crypto.subtle.exportKey('raw', key);
  return arrayBufferToBase64(exported);
}

/**
 * Import symmetric key from base64
 */
export async function importSymmetricKey(base64Key: string): Promise<CryptoKey> {
  const keyData = base64ToArrayBuffer(base64Key);
  return crypto.subtle.importKey(
    'raw',
    keyData,
    { name: SYMMETRIC_ALGORITHM, length: KEY_LENGTH },
    true,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt data with symmetric key
 * Returns base64 encoded string with IV prepended
 */
export async function encryptData(data: unknown, key: CryptoKey): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12)); // 96-bit IV for AES-GCM
  const plaintext = new TextEncoder().encode(JSON.stringify(data));
  
  const ciphertext = await crypto.subtle.encrypt(
    {
      name: SYMMETRIC_ALGORITHM,
      iv,
    },
    key,
    plaintext
  );
  
  // Prepend IV to ciphertext
  const combined = new Uint8Array(iv.length + ciphertext.byteLength);
  combined.set(iv);
  combined.set(new Uint8Array(ciphertext), iv.length);
  
  return arrayBufferToBase64(combined.buffer);
}

/**
 * Decrypt data with symmetric key
 * Expects base64 encoded string with IV prepended
 */
export async function decryptData(encryptedBase64: string, key: CryptoKey): Promise<unknown> {
  const combined = base64ToArrayBuffer(encryptedBase64);
  const iv = combined.slice(0, 12);
  const ciphertext = combined.slice(12);
  
  const plaintext = await crypto.subtle.decrypt(
    {
      name: SYMMETRIC_ALGORITHM,
      iv: new Uint8Array(iv),
    },
    key,
    ciphertext
  );
  
  const decoded = new TextDecoder().decode(plaintext);
  return JSON.parse(decoded);
}

// ============ KEY MANAGEMENT (IndexedDB) ============

/**
 * Store symmetric key in IndexedDB
 */
export async function storeSymmetricKey(key: CryptoKey): Promise<void> {
  const exported = await exportSymmetricKey(key);
  await storeInDB(SYMMETRIC_KEY_ID, exported);
}

/**
 * Retrieve symmetric key from IndexedDB
 */
export async function retrieveSymmetricKey(): Promise<CryptoKey | null> {
  const exported = await getFromDB(SYMMETRIC_KEY_ID);
  if (!exported) return null;
  return importSymmetricKey(exported);
}

// ============ UTILITY FUNCTIONS ============

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}
