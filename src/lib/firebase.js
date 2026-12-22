import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import { getFirestore } from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyC0xMLMVEeiMQZN8egySRPBV4tGKyi3fTw',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'campus-navigation-b1797.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'campus-navigation-b1797',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'campus-navigation-b1797.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '763044241016',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:763044241016:web:32ef78f67a32027a9fd78d',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-46QPSC482B',
};

// Reuse existing app instance across Vite HMR reloads
export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app);

let analyticsInstance = null;
export async function initAnalytics() {
  if (analyticsInstance) return analyticsInstance;
  try {
    const supported = await isSupported();
    if (supported) {
      analyticsInstance = getAnalytics(app);
    }
  } catch {
    // Analytics unavailable in restricted/headless contexts
  }
  return analyticsInstance;
}
