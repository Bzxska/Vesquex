import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';
import rawConfig from '../../firebase-applet-config.json';

export interface VesquexFirebaseConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId: string;
  storageBucket: string;
  messagingSenderId: string;
  measurementId?: string;
  oAuthClientId?: string;
  recaptchaSiteKey?: string;
}

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

export const firebaseConfig: VesquexFirebaseConfig = {
  projectId: env.VITE_FIREBASE_PROJECT_ID || rawConfig.projectId,
  appId: env.VITE_FIREBASE_APP_ID || rawConfig.appId,
  apiKey: env.VITE_FIREBASE_API_KEY || rawConfig.apiKey,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || rawConfig.authDomain,
  firestoreDatabaseId: env.VITE_FIREBASE_DATABASE_ID || rawConfig.firestoreDatabaseId,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || rawConfig.storageBucket,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || rawConfig.messagingSenderId,
  measurementId: rawConfig.measurementId || '',
  oAuthClientId: rawConfig.oAuthClientId || '',
  recaptchaSiteKey: rawConfig.recaptchaSiteKey || '',
};

function isPlaceholder(val: string | undefined): boolean {
  if (!val) return true;
  const trimmed = val.trim();
  return !trimmed || (trimmed.startsWith('<') && trimmed.endsWith('>'));
}

export const isFirebaseConfigured: boolean =
  !isPlaceholder(firebaseConfig.projectId) &&
  !isPlaceholder(firebaseConfig.apiKey) &&
  !isPlaceholder(firebaseConfig.appId) &&
  !isPlaceholder(firebaseConfig.firestoreDatabaseId);

export const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth: Auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Always bind explicitly to the named Vesquex Firestore database ID (never omit firestoreDatabaseId).
export const db: Firestore = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export const storage: FirebaseStorage = firebaseConfig.storageBucket
  ? getStorage(app, `gs://${firebaseConfig.storageBucket.replace(/^gs:\/\//, '')}`)
  : getStorage(app);

let probeStarted = false;
export function runFirestoreStartupProbe(onOfflineDetected?: (offline: boolean) => void): void {
  if (probeStarted || !isFirebaseConfigured) return;
  probeStarted = true;
  void getDocFromServer(doc(db, 'test', 'connection'))
    .then(() => {
      onOfflineDetected?.(false);
    })
    .catch((err: unknown) => {
      const message = err instanceof Error ? err.message : String(err);
      if (message.toLowerCase().includes('the client is offline')) {
        onOfflineDetected?.(true);
      }
      // Permission-denied errors on the probe doc are explicitly ignored.
    });
}
