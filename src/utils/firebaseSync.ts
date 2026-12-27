import type { ShopState } from '../types/shop';
import { appendAuditLog, safeJsonParse } from './security';

const FIREBASE_CFG_KEY = 'shop1_firebase_spark_cfg_v1';
const SPARK_APP_NAME = 'shop1-spark';

export interface FirebaseSparkConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  databaseId?: string;
}

export interface CloudSyncStatus {
  configured: boolean;
  signedIn: boolean;
  userEmail: string | null;
  userName: string | null;
  syncing: boolean;
  lastSyncedAt: string | null;
  error: string | null;
}

export const INITIAL_CLOUD_STATUS: CloudSyncStatus = {
  configured: false,
  signedIn: false,
  userEmail: null,
  userName: null,
  syncing: false,
  lastSyncedAt: null,
  error: null,
};

export const RECOMMENDED_FIRESTORE_RULES = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isOwner(ownerId) {
      return request.auth != null && request.auth.uid == ownerId;
    }
    function isValidShopLedger(data) {
      return data.keys().hasAll(['ownerId', 'version', 'meta', 'transactions', 'credits', 'shelfItems', 'catalog', 'updatedAt'])
        && data.keys().hasOnly(['ownerId', 'version', 'meta', 'transactions', 'credits', 'shelfItems', 'catalog', 'updatedAt'])
        && data.ownerId is string && data.ownerId.size() > 0 && data.ownerId.size() <= 128
        && data.version == 1
        && data.meta is map
        && data.meta.shopName is string && data.meta.shopName.size() <= 120
        && data.meta.dailyGoal is number && data.meta.dailyGoal >= 0
        && data.meta.updatedAt is string && data.meta.updatedAt.size() <= 64
        && data.transactions is list && data.transactions.size() <= 5000
        && data.credits is list && data.credits.size() <= 5000
        && data.shelfItems is list && data.shelfItems.size() <= 5000
        && data.catalog is list && data.catalog.size() <= 5000
        && data.updatedAt is string && data.updatedAt.size() <= 64;
    }
    match /shop_ledgers/{ownerId} {
      allow get, list: if isOwner(ownerId);
      allow create: if isOwner(ownerId)
        && request.resource.data.ownerId == ownerId
        && isValidShopLedger(request.resource.data);
      allow update: if isOwner(ownerId)
        && !request.resource.data.diff(resource.data).affectedKeys().hasAny(['ownerId'])
        && isValidShopLedger(request.resource.data);
      allow delete: if isOwner(ownerId);
    }
  }
}`;

function cleanStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

/**
 * Safely parses either JSON or a pasted JS `const firebaseConfig = { ... };` snippet
 * without using eval() or new Function().
 */
export function parseFirebaseConfigInput(
  raw: string,
): { ok: true; config: FirebaseSparkConfig } | { ok: false; error: string } {
  const input = raw.trim();
  if (!input) {
    return { ok: false, error: 'กรุณาวาง firebaseConfig จากหน้า Project Settings ของ Firebase' };
  }
  if (input.length > 8000) {
    return { ok: false, error: 'ข้อความ firebaseConfig ยาวเกินกำหนด' };
  }

  let parsedObj: Record<string, unknown> | null = null;
  if (input.startsWith('{') && input.endsWith('}')) {
    const jsonAttempt = safeJsonParse<Record<string, unknown>>(input);
    if (jsonAttempt && typeof jsonAttempt === 'object') {
      parsedObj = jsonAttempt;
    }
  }

  if (!parsedObj) {
    // Extract quoted key/value pairs from JS snippet safely via regex
    const extracted: Record<string, string> = {};
    const keys = [
      'apiKey',
      'authDomain',
      'projectId',
      'appId',
      'storageBucket',
      'messagingSenderId',
      'databaseId',
      'firestoreDatabaseId',
    ];
    for (const k of keys) {
      const re = new RegExp(`["']?${k}["']?\\s*:\\s*["']([^"'\\n\\r]+)["']`);
      const m = input.match(re);
      if (m && m[1]) extracted[k] = m[1];
    }
    parsedObj = extracted;
  }

  const apiKey = cleanStr(parsedObj.apiKey, 160);
  const authDomain = cleanStr(parsedObj.authDomain, 200);
  const projectId = cleanStr(parsedObj.projectId, 120);
  const appId = cleanStr(parsedObj.appId, 160);
  const storageBucket = cleanStr(parsedObj.storageBucket, 200) || undefined;
  const messagingSenderId = cleanStr(parsedObj.messagingSenderId, 80) || undefined;
  const databaseId =
    cleanStr(parsedObj.databaseId, 120) || cleanStr(parsedObj.firestoreDatabaseId, 120) || undefined;

  if (!apiKey || !authDomain || !projectId || !appId) {
    return {
      ok: false,
      error: 'ข้อมูลไม่ครบ กรุณาระบุ apiKey, authDomain, projectId และ appId จาก Firebase Console',
    };
  }
  if (/^https?:\/\//i.test(authDomain) || /\s/.test(authDomain)) {
    return {
      ok: false,
      error: 'authDomain ต้องเป็นชื่อโดเมนอย่างเดียว เช่น your-app.firebaseapp.com (ห้ามใส่ http://)',
    };
  }
  if (!/^[a-z0-9-]+$/i.test(projectId)) {
    return { ok: false, error: 'projectId ไม่ถูกต้อง (ใช้ได้เฉพาะตัวอักษร ตัวเลข และขีดกลาง)' };
  }

  return {
    ok: true,
    config: {
      apiKey,
      authDomain,
      projectId,
      appId,
      ...(storageBucket ? { storageBucket } : {}),
      ...(messagingSenderId ? { messagingSenderId } : {}),
      ...(databaseId ? { databaseId } : {}),
    },
  };
}

export function loadFirebaseSparkConfig(): FirebaseSparkConfig | null {
  try {
    const raw = localStorage.getItem(FIREBASE_CFG_KEY);
    if (!raw) return null;
    const parsed = safeJsonParse<FirebaseSparkConfig>(raw);
    if (
      parsed &&
      typeof parsed.apiKey === 'string' &&
      typeof parsed.authDomain === 'string' &&
      typeof parsed.projectId === 'string' &&
      typeof parsed.appId === 'string'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveFirebaseSparkConfig(cfg: FirebaseSparkConfig): void {
  try {
    localStorage.setItem(FIREBASE_CFG_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearFirebaseSparkConfig(): void {
  try {
    localStorage.removeItem(FIREBASE_CFG_KEY);
  } catch {
    // Ignore
  }
}

function stripUndefined<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function friendlyAuthError(err: unknown): string {
  const code = typeof (err as { code?: unknown })?.code === 'string' ? (err as { code: string }).code : '';
  if (code === 'auth/popup-blocked') {
    return 'เบราว์เซอร์บล็อกหน้าต่างล็อกอิน กรุณาอนุญาตป๊อปอัปแล้วลองใหม่';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'ยกเลิกการเข้าสู่ระบบด้วย Google';
  }
  if (code === 'auth/unauthorized-domain') {
    return `โดเมน ${window.location.hostname} ยังไม่ได้เพิ่มใน Authorized domains ของ Firebase Authentication`;
  }
  if (code === 'permission-denied') {
    return 'สิทธิ์ Firestore ไม่เพียงพอ กรุณาคัดลอก Firestore Security Rules ไปวางในแท็บ Rules';
  }
  return err instanceof Error ? err.message : 'เชื่อมต่อ Firebase ไม่สำเร็จ';
}

let activeSignature = '';

async function ensureFirebaseInstance(cfg: FirebaseSparkConfig) {
  const [{ initializeApp, getApps, deleteApp }, { getAuth }, { getFirestore }] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
    import('firebase/firestore'),
  ]);

  const sig = `${cfg.projectId}|${cfg.appId}|${cfg.apiKey}|${cfg.databaseId ?? ''}`;
  const existing = getApps().find((a) => a.name === SPARK_APP_NAME);
  let app = existing;
  if (existing && activeSignature !== sig) {
    await deleteApp(existing);
    app = undefined;
  }
  if (!app) {
    app = initializeApp(
      {
        apiKey: cfg.apiKey,
        authDomain: cfg.authDomain,
        projectId: cfg.projectId,
        appId: cfg.appId,
        storageBucket: cfg.storageBucket,
        messagingSenderId: cfg.messagingSenderId,
      },
      SPARK_APP_NAME,
    );
    activeSignature = sig;
  }

  const auth = getAuth(app);
  const db = cfg.databaseId ? getFirestore(app, cfg.databaseId) : getFirestore(app);
  return { auth, db };
}

export async function startFirebaseCloudSession(
  cfg: FirebaseSparkConfig,
  callbacks: {
    onStatus: (patch: Partial<CloudSyncStatus>) => void;
    onRemoteState: (remoteState: ShopState, updatedAt: string) => void;
    onRemoteEmpty?: () => void;
  },
): Promise<() => void> {
  let cancelled = false;
  let unsubDoc: (() => void) | null = null;
  let unsubAuth: (() => void) | null = null;

  try {
    const [{ onAuthStateChanged }, { doc, onSnapshot }] = await Promise.all([
      import('firebase/auth'),
      import('firebase/firestore'),
    ]);
    const { auth, db } = await ensureFirebaseInstance(cfg);
    if (cancelled) return () => {};

    callbacks.onStatus({ configured: true, error: null });

    unsubAuth = onAuthStateChanged(auth, (user) => {
      if (unsubDoc) {
        unsubDoc();
        unsubDoc = null;
      }
      if (!user) {
        callbacks.onStatus({
          configured: true,
          signedIn: false,
          userEmail: null,
          userName: null,
          syncing: false,
        });
        return;
      }

      callbacks.onStatus({
        configured: true,
        signedIn: true,
        userEmail: user.email,
        userName: user.displayName,
        syncing: true,
        error: null,
      });

      const ref = doc(db, 'shop_ledgers', user.uid);
      unsubDoc = onSnapshot(
        ref,
        (snap) => {
          if (!snap.exists()) {
            callbacks.onStatus({ syncing: false });
            callbacks.onRemoteEmpty?.();
            return;
          }
          const data = snap.data();
          if (
            data &&
            data.version === 1 &&
            data.meta &&
            Array.isArray(data.transactions) &&
            Array.isArray(data.credits) &&
            Array.isArray(data.shelfItems)
          ) {
            const remoteUpdated = typeof data.updatedAt === 'string' ? data.updatedAt : '';
            callbacks.onRemoteState(
              {
                version: 1,
                meta: data.meta,
                transactions: data.transactions,
                credits: data.credits,
                shelfItems: data.shelfItems,
                catalog: Array.isArray(data.catalog) ? data.catalog : [],
              },
              remoteUpdated,
            );
            callbacks.onStatus({
              syncing: false,
              lastSyncedAt: remoteUpdated || new Date().toISOString(),
              error: null,
            });
          } else {
            callbacks.onStatus({ syncing: false });
          }
        },
        (err) => {
          callbacks.onStatus({
            syncing: false,
            error: friendlyAuthError(err),
          });
        },
      );
    });
  } catch (err) {
    if (!cancelled) {
      callbacks.onStatus({
        configured: true,
        syncing: false,
        error: friendlyAuthError(err),
      });
    }
  }

  return () => {
    cancelled = true;
    unsubDoc?.();
    unsubAuth?.();
  };
}

export async function signInFirebaseSpark(
  cfg: FirebaseSparkConfig,
): Promise<{ ok: true; email: string | null; name: string | null } | { ok: false; error: string }> {
  try {
    if (window.location.hostname === '127.0.0.1') {
      const next = new URL(window.location.href);
      next.hostname = 'localhost';
      window.location.replace(next.toString());
      return { ok: false, error: 'กำลังสลับไปที่ localhost เพื่อเข้าสู่ระบบ Google' };
    }
    const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');
    const { auth } = await ensureFirebaseInstance(cfg);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    appendAuditLog('เชื่อมต่อฐานข้อมูล Firebase สำเร็จ', cred.user.email || cfg.projectId, 'secure');
    return { ok: true, email: cred.user.email, name: cred.user.displayName };
  } catch (err) {
    return { ok: false, error: friendlyAuthError(err) };
  }
}

export async function pushShopStateToFirebase(
  cfg: FirebaseSparkConfig,
  state: ShopState,
): Promise<{ ok: true; updatedAt: string } | { ok: false; error: string }> {
  try {
    const { doc, setDoc } = await import('firebase/firestore');
    const { auth, db } = await ensureFirebaseInstance(cfg);
    const user = auth.currentUser;
    if (!user) {
      return { ok: false, error: 'กรุณาเข้าสู่ระบบด้วย Google ก่อนซิงก์ข้อมูล' };
    }
    const updatedAt = state.meta.updatedAt || new Date().toISOString();
    const payload = stripUndefined({
      ownerId: user.uid,
      version: 1 as const,
      meta: {
        shopName: (state.meta.shopName || 'ร้านค้า 1').slice(0, 120),
        dailyGoal: Math.max(0, Number(state.meta.dailyGoal) || 0),
        updatedAt,
      },
      transactions: state.transactions.slice(0, 5000),
      credits: state.credits.slice(0, 5000),
      shelfItems: state.shelfItems.slice(0, 5000),
      catalog: state.catalog.slice(0, 5000),
      updatedAt,
    });
    await setDoc(doc(db, 'shop_ledgers', user.uid), payload);
    return { ok: true, updatedAt };
  } catch (err) {
    return { ok: false, error: friendlyAuthError(err) };
  }
}

export async function signOutFirebaseSpark(): Promise<void> {
  try {
    const [{ getApps }, { getAuth, signOut }] = await Promise.all([
      import('firebase/app'),
      import('firebase/auth'),
    ]);
    const existing = getApps().find((a) => a.name === SPARK_APP_NAME);
    if (!existing) return;
    await signOut(getAuth(existing));
    appendAuditLog('ออกจากระบบ Firebase Spark', 'สลับกลับเป็นโหมดเก็บข้อมูลในเครื่อง', 'info');
  } catch {
    // Ignore sign-out errors
  }
}
