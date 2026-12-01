import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getAnalytics } from 'firebase/analytics';

const cleanEnv = (val: unknown, fallback: string) => {
  if (typeof val === 'string' && val.trim() !== '' && !val.trim().startsWith('your-')) {
    return val.trim();
  }
  return fallback;
};

const firebaseConfig = {
  apiKey: cleanEnv(import.meta.env.VITE_FIREBASE_API_KEY, 'AIzaSyCXdHifo5S912VkGjiuero3yn7HJF2GEi8'),
  authDomain: cleanEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN, 'dineflow-676d8.firebaseapp.com'),
  projectId: cleanEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID, 'dineflow-676d8'),
  storageBucket: cleanEnv(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET, 'dineflow-676d8.firebasestorage.app'),
  messagingSenderId: cleanEnv(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID, '216209410925'),
  appId: cleanEnv(import.meta.env.VITE_FIREBASE_APP_ID, '1:216209410925:web:1c041b40a9b6e8eecfe864'),
  measurementId: cleanEnv(import.meta.env.VITE_FIREBASE_MEASUREMENT_ID, 'G-QY97N0HSGX'),
};

const requiredFirebaseKeys = [
  firebaseConfig.apiKey,
  firebaseConfig.authDomain,
  firebaseConfig.projectId,
  firebaseConfig.appId,
];

export const isFirebaseConfigured = requiredFirebaseKeys.every(
  value => typeof value === 'string' && value.trim() !== '' && !value.startsWith('your-'),
);

export const firebaseApp = isFirebaseConfigured ? initializeApp(firebaseConfig) : null;
export const firebaseAuth = firebaseApp ? getAuth(firebaseApp) : null;
export const firebaseDb = firebaseApp ? getFirestore(firebaseApp) : null;
export const firebaseAnalytics =
  firebaseApp &&
  import.meta.env.VITE_ANALYTICS_ENABLED !== 'false' &&
  typeof window !== 'undefined' &&
  typeof firebaseConfig.measurementId === 'string' &&
  firebaseConfig.measurementId.trim() !== '' &&
  !firebaseConfig.measurementId.startsWith('your-')
    ? getAnalytics(firebaseApp)
    : null;
