import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getAnalytics } from 'firebase/analytics';

const cleanEnv = (val: unknown) => {
  if (typeof val === 'string' && val.trim() !== '' && !val.trim().startsWith('your-')) {
    return val.trim();
  }
  return '';
};

// Không gắn cứng thông tin Firebase thật làm giá trị mặc định: thiếu .env thì vô hiệu hóa Firebase client an toàn.
const firebaseConfig = {
  apiKey: cleanEnv(import.meta.env.VITE_FIREBASE_API_KEY),
  authDomain: cleanEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN),
  projectId: cleanEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID),
  storageBucket: cleanEnv(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: cleanEnv(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID),
  appId: cleanEnv(import.meta.env.VITE_FIREBASE_APP_ID),
  measurementId: cleanEnv(import.meta.env.VITE_FIREBASE_MEASUREMENT_ID),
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

const app = isFirebaseConfigured ? initializeApp(firebaseConfig) : null;
export const firebaseAuth = app ? getAuth(app) : null;
export const firebaseDb = app ? getFirestore(app) : null;
export const firebaseAnalytics =
  app &&
  typeof window !== 'undefined' &&
  typeof firebaseConfig.measurementId === 'string' &&
  firebaseConfig.measurementId.trim() !== '' &&
  !firebaseConfig.measurementId.startsWith('your-')
    ? getAnalytics(app)
    : null;
