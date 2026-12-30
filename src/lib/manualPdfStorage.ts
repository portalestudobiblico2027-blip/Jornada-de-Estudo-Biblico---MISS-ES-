import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';

export const MAX_MANUAL_PDF_BYTES = 1024 * 1024; // 1 MB (exact 1,048,576 bytes)
export const MANUAL_PDF_CHUNK_SIZE = 300_000; // base64 chars per Firestore doc (well under 1 MiB doc limit)
export const MAX_MANUAL_PDF_CHUNKS = 6; // supports up to 1.8 MB base64 (~1.35 MB binary)
export const FIRESTORE_PDF_PREFIX = 'firestore-pdf://';

const IDB_NAME = 'jeb2027_manual_pdf_store';
const IDB_STORE = 'pdfs';
const IDB_CURRENT_KEY = 'current';

export interface FirestorePdfRef {
  versionId: string;
  totalChunks: number;
}

export interface StoredLocalManualPdf {
  versionId: string;
  totalChunks: number;
  base64: string;
  fileName: string;
  sizeBytes: number;
  updatedAtIso: string;
  uploadedToCloud: boolean;
}

export function buildFirestorePdfPointer(
  versionId: string,
  totalChunks: number
): string {
  return `${FIRESTORE_PDF_PREFIX}${versionId}:${totalChunks}`;
}

export function parseFirestorePdfPointer(
  raw: string | undefined
): FirestorePdfRef | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith(FIRESTORE_PDF_PREFIX)) return null;
  const body = trimmed.slice(FIRESTORE_PDF_PREFIX.length);
  const [versionId, totalStr] = body.split(':');
  const totalChunks = Number.parseInt(totalStr || '', 10);
  if (
    !versionId ||
    !/^[a-zA-Z0-9_-]{4,64}$/.test(versionId) ||
    !Number.isInteger(totalChunks) ||
    totalChunks < 1 ||
    totalChunks > MAX_MANUAL_PDF_CHUNKS
  ) {
    return null;
  }
  return { versionId, totalChunks };
}

export function createManualPdfVersionId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `mpdf${Date.now().toString(36)}${rand}`.slice(0, 48);
}

export function chunkDocId(versionId: string, index: number): string {
  return `${versionId}-${index}`;
}

export function computeChunkCount(base64Length: number): number {
  return Math.max(1, Math.ceil(base64Length / MANUAL_PDF_CHUNK_SIZE));
}

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const database = req.result;
        if (!database.objectStoreNames.contains(IDB_STORE)) {
          database.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveLocalManualPdf(
  record: StoredLocalManualPdf
): Promise<void> {
  const database = await openIdb();
  if (!database) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = database.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(record, IDB_CURRENT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    } finally {
      database.close();
    }
  });
}

export async function loadLocalManualPdf(): Promise<StoredLocalManualPdf | null> {
  const database = await openIdb();
  if (!database) return null;
  return await new Promise((resolve) => {
    try {
      const tx = database.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_CURRENT_KEY);
      req.onsuccess = () => {
        const val = req.result as StoredLocalManualPdf | undefined;
        resolve(val && typeof val.base64 === 'string' ? val : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    } finally {
      database.close();
    }
  });
}

export async function clearLocalManualPdf(): Promise<void> {
  const database = await openIdb();
  if (!database) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = database.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_CURRENT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    } finally {
      database.close();
    }
  });
}

export function base64ToArrayBuffer(rawBase64: string): ArrayBuffer {
  const clean = rawBase64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Uploads chunked base64 PDF (up to 1 MB) to Firestore /manualPdfChunks.
 * Staff-authenticated only; visitors can read chunks directly by ID with no login.
 */
export async function uploadManualPdfChunksToFirestore(
  record: StoredLocalManualPdf,
  uid: string
): Promise<void> {
  const cleanBase64 = record.base64.replace(/\s+/g, '');
  const totalChunks = computeChunkCount(cleanBase64.length);
  if (totalChunks > MAX_MANUAL_PDF_CHUNKS) {
    throw new Error('O arquivo PDF excede o limite máximo de 1 MB.');
  }

  const batch = writeBatch(db);
  for (let i = 0; i < totalChunks; i += 1) {
    const start = i * MANUAL_PDF_CHUNK_SIZE;
    const chunkData = cleanBase64.slice(start, start + MANUAL_PDF_CHUNK_SIZE);
    const id = chunkDocId(record.versionId, i);
    batch.set(doc(db, 'manualPdfChunks', id), {
      versionId: record.versionId,
      index: i,
      totalChunks,
      data: chunkData,
      fileName: record.fileName.trim().slice(0, 180) || 'manual-2027.pdf',
      uploadedBy: uid,
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();

  await saveLocalManualPdf({
    ...record,
    totalChunks,
    uploadedToCloud: true,
  });
}

/**
 * Reads a chunked Manual PDF directly from Firestore by deterministic IDs
 * (public read, zero Google login required). Checks local IndexedDB cache first
 * when it matches the requested versionId.
 */
export async function loadManualPdfBytesByPointer(
  pointer: string
): Promise<ArrayBuffer | null> {
  const ref = parseFirestorePdfPointer(pointer);
  if (!ref) return null;

  // Prefer matching local IndexedDB copy for instant zero-read preview/download
  const local = await loadLocalManualPdf();
  if (local && local.versionId === ref.versionId && local.base64) {
    try {
      return base64ToArrayBuffer(local.base64);
    } catch {
      // Fall through to cloud read
    }
  }

  const snaps = await Promise.all(
    Array.from({ length: ref.totalChunks }, (_, idx) =>
      getDoc(doc(db, 'manualPdfChunks', chunkDocId(ref.versionId, idx)))
    )
  );

  const parts: string[] = [];
  for (let i = 0; i < snaps.length; i += 1) {
    const snap = snaps[i];
    if (!snap.exists()) return null;
    const data = snap.data() as { data?: string };
    if (typeof data.data !== 'string' || !data.data) return null;
    parts.push(data.data);
  }

  try {
    return base64ToArrayBuffer(parts.join(''));
  } catch {
    return null;
  }
}

/**
 * Best-effort cleanup of old chunk documents from Firestore when a Manual PDF
 * is removed or replaced by a newer version.
 */
export async function deleteManualPdfChunksFromFirestore(
  pointer: string | undefined
): Promise<void> {
  const ref = parseFirestorePdfPointer(pointer);
  if (!ref) return;
  await Promise.allSettled(
    Array.from({ length: ref.totalChunks }, (_, idx) =>
      deleteDoc(doc(db, 'manualPdfChunks', chunkDocId(ref.versionId, idx)))
    )
  );
}
