import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  doc,
  setDoc,
  deleteDoc,
  collection,
  getDocs,
  limit,
  query,
} from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: process.env.FIREBASE_API_KEY || 'AIzaSyC0xMLMVEeiMQZN8egySRPBV4tGKyi3fTw',
  authDomain: process.env.FIREBASE_AUTH_DOMAIN || 'campus-navigation-b1797.firebaseapp.com',
  projectId: process.env.FIREBASE_PROJECT_ID || 'campus-navigation-b1797',
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET || 'campus-navigation-b1797.firebasestorage.app',
  messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || '763044241016',
  appId: process.env.FIREBASE_APP_ID || '1:763044241016:web:32ef78f67a32027a9fd78d',
  measurementId: process.env.FIREBASE_MEASUREMENT_ID || 'G-46QPSC482B',
};

let firestoreDb = null;

export function getFirebaseDb() {
  if (firestoreDb) return firestoreDb;
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  firestoreDb = getFirestore(app);
  return firestoreDb;
}

/**
 * Checks live Cloud Firestore connectivity using a lightweight read probe.
 * Returns exact real status without faking success.
 */
export async function checkFirebaseStatus() {
  try {
    const db = getFirebaseDb();
    await getDocs(query(collection(db, 'campus_locations'), limit(1)));
    return {
      connected: true,
      projectId: firebaseConfig.projectId,
      authDomain: firebaseConfig.authDomain,
      status: 'connected',
      message: 'Connected to Cloud Firestore.',
    };
  } catch (err) {
    const code = err?.code || 'unknown';
    const message = err?.message || 'Unable to reach Cloud Firestore.';
    return {
      connected: false,
      projectId: firebaseConfig.projectId,
      authDomain: firebaseConfig.authDomain,
      status: code,
      message,
    };
  }
}

/**
 * Best-effort sync of a single document to Firestore (never throws into callers).
 * Password hashes and session tokens are NEVER synced to Firestore.
 */
export async function syncDocumentToFirestore(collectionName, docId, payload) {
  try {
    const db = getFirebaseDb();
    await setDoc(
      doc(db, collectionName, String(docId)),
      { ...payload, syncedAt: new Date().toISOString() },
      { merge: true }
    );
    return { ok: true };
  } catch (err) {
    console.warn(`[firebase] sync skipped for ${collectionName}/${docId}: ${err?.code || err?.message}`);
    return { ok: false, error: err?.code || err?.message || 'sync_failed' };
  }
}

export async function deleteDocumentFromFirestore(collectionName, docId) {
  try {
    const db = getFirebaseDb();
    await deleteDoc(doc(db, collectionName, String(docId)));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.code || err?.message || 'delete_failed' };
  }
}
