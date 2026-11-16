import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore } from 'firebase/firestore';
import { getAuth, Auth } from 'firebase/auth';
import { getFunctions, Functions } from 'firebase/functions';
import { getAnalytics, Analytics, isSupported } from 'firebase/analytics';
import { getMessaging, Messaging } from 'firebase/messaging';

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyCsoexM3FipwU1P6CEF_1GCX1Q6gnbwJBY",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "saloon-b77ad.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "saloon-b77ad",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "saloon-b77ad.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "970863751547",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:970863751547:web:e8b7740a658822cb52cdde",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-84ZMCSC6T7"
};

export const isFirebaseConfigured = true;

let app: FirebaseApp;
let db: Firestore;
let auth: Auth;
let functions: Functions;
let analytics: Analytics | null = null;
let messaging: Messaging | null = null;

try {
  app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
  db = getFirestore(app);
  auth = getAuth(app);
  functions = getFunctions(app);

  if (typeof window !== 'undefined') {
    isSupported().then((supported) => {
      if (supported) {
        analytics = getAnalytics(app);
        console.info("📊 [Firebase Analytics] Initialized successfully");
      }
    });

    try {
      if ('serviceWorker' in navigator && 'PushManager' in window) {
        messaging = getMessaging(app);
      }
    } catch (e) {
      console.warn("FCM messaging not supported in this client environment:", e);
    }
  }

  console.info("⚡ [Firebase] Connected to project:", firebaseConfig.projectId);
} catch (error) {
  console.error("⚠️ [Firebase] Initialization error:", error);
}

export { app, db, auth, functions, analytics, messaging };
