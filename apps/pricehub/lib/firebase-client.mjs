/**
 * PriceHub Egypt — Identity-Only Firebase Auth, Atomic Invites, Account-Status RBAC & Isolated Merchant Offers
 */

import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithCredential,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js';
import {
  getFirestore,
  doc,
  collection,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  deleteDoc,
  writeBatch,
  query,
  where,
  limit,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js';
import {
  classifyFirestoreError,
  estimateQueryBillableReads
} from '/lib/pricehub-core.mjs';

export const SUPER_ADMIN_EMAIL = 'ossam.hashim@gmail.com';
export const PREFERRED_HOSTING_DOMAIN = 'https://pricehub-eg.web.app';

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write'
};

let app = null;
export let db = null;
export let auth = null;
export let firebaseConfig = null;

const FIRESTORE_QUOTA_FLAG_KEY = 'pricehub_fs_quota_exhausted_v1';
const FIRESTORE_QUOTA_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes circuit breaker

export function isQuotaExceededError(error) {
  return classifyFirestoreError(error).shouldTripQuotaBreaker;
}

function checkQuotaCircuitBreaker() {
  try {
    const raw = sessionStorage.getItem(FIRESTORE_QUOTA_FLAG_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    if (Number.isFinite(ts) && Date.now() - ts < FIRESTORE_QUOTA_COOLDOWN_MS) {
      firestoreReadStats.quotaExhausted = true;
      return true;
    }
    sessionStorage.removeItem(FIRESTORE_QUOTA_FLAG_KEY);
  } catch {
    // Ignore storage errors
  }
  return false;
}

function markFirestoreQuotaExhausted(errMessage = '') {
  firestoreReadStats.quotaExhausted = true;
  firestoreReadStats.lastQuotaError = String(errMessage || 'Quota limit exceeded');
  try {
    sessionStorage.setItem(FIRESTORE_QUOTA_FLAG_KEY, String(Date.now()));
  } catch {
    // Ignore
  }
}

function recordFirestoreErrorTelemetry(error) {
  const classification = classifyFirestoreError(error);
  if (classification.category === 'auth_or_permission') {
    firestoreReadStats.authOrPermissionErrors += 1;
    firestoreReadStats.lastAuthOrConfigError = String(error?.message || error || 'permission-denied');
  } else if (classification.category === 'config_or_query') {
    firestoreReadStats.configOrQueryErrors += 1;
    firestoreReadStats.lastAuthOrConfigError = String(error?.message || error || 'config_or_query_error');
  } else if (classification.shouldTripQuotaBreaker) {
    markFirestoreQuotaExhausted(error?.message);
  }
  return classification;
}

function recordFirestoreReadTelemetry({
  operation = 'list',
  docsReturned = 0,
  isAdminRuleProtected = false,
  networkRequestsCount = 1
} = {}) {
  const est = estimateQueryBillableReads({
    operation,
    docsReturned,
    isAdminRuleProtected
  });
  firestoreReadStats.sdkCalls += networkRequestsCount;
  firestoreReadStats.networkRequests += networkRequestsCount;
  firestoreReadStats.networkQueriesExecuted += networkRequestsCount;
  firestoreReadStats.documentsReturned += est.docsReturned;
  firestoreReadStats.networkDocumentsRead += est.docsReturned;
  firestoreReadStats.estimatedClientDocumentReads += est.estimatedClientDocumentReads;
  firestoreReadStats.estimatedRuleLookupReads += est.estimatedRuleLookupReads;
  firestoreReadStats.estimatedTotalBillableReads += est.estimatedTotalBillableReads;
  firestoreReadStats.billableDocumentReads = firestoreReadStats.estimatedClientDocumentReads;
  firestoreReadStats.lastCacheSource = 'network';
}

export function handleFirestoreError(error, operationType, path) {
  const classification = recordFirestoreErrorTelemetry(error);
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    errorCategory: classification.category,
    authInfo: {
      userId: auth?.currentUser?.uid || null,
      email: auth?.currentUser?.email || null,
      emailVerified: auth?.currentUser?.emailVerified || null,
      isAnonymous: auth?.currentUser?.isAnonymous || null,
      tenantId: auth?.currentUser?.tenantId || null,
      providerInfo:
        auth?.currentUser?.providerData?.map(provider => ({
          providerId: provider.providerId,
          email: provider.email
        })) || []
    },
    operationType,
    path
  };

  if (classification.shouldTripQuotaBreaker) {
    console.warn('Firestore Spark Daily Quota Reached (Circuit Breaker Active):', path, operationType);
    if (operationType === OperationType.GET || operationType === OperationType.LIST) {
      return null;
    }
  }

  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection() {
  if (!db || checkQuotaCircuitBreaker()) return;
  try {
    if (sessionStorage.getItem('pricehub_fs_conn_tested_v1') === '1') return;
    sessionStorage.setItem('pricehub_fs_conn_tested_v1', '1');
    await getDocFromServer(doc(db, 'test', 'connection'));
    recordFirestoreReadTelemetry({ operation: 'get', docsReturned: 0, isAdminRuleProtected: false });
  } catch (error) {
    const classification = recordFirestoreErrorTelemetry(error);
    if (classification.shouldTripQuotaBreaker) {
      return;
    }
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function sanitizeFirestoreId(raw, maxLen = 128) {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  return (cleaned || 'item').slice(0, maxLen);
}

function stableShortHash(input) {
  let h1 = 0x811c9dc5;
  const s = String(input || '');
  for (let i = 0; i < s.length; i++) {
    h1 ^= s.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return (h1 >>> 0).toString(36).padStart(7, '0');
}

export function buildMerchantOfferDocId(variantId, merchantId, sourceOfferId) {
  const v = sanitizeFirestoreId(variantId, 44);
  const m = sanitizeFirestoreId(merchantId, 32);
  const hash = stableShortHash(`${variantId}::${merchantId}::${sourceOfferId}`);
  const s = sanitizeFirestoreId(sourceOfferId, 30);
  return `${v}__${m}__${s}__${hash}`.slice(0, 128);
}

export async function initFirebaseClient(onAuthCallback) {
  try {
    const res = await fetch('/firebase-applet-config.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('Missing /firebase-applet-config.json');
    firebaseConfig = await res.json();

    app = initializeApp(firebaseConfig);
    db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
    auth = getAuth(app);

    checkQuotaCircuitBreaker();

    onAuthStateChanged(auth, async user => {
      if (!user) {
        onAuthCallback({ user: null, profile: null });
        return;
      }

      // Zero-Read Public Architecture: Only query Firestore /users/{uid} when the user is on
      // an authenticated workflow route (/admin, /merchant, /invite) or explicitly triggers login.
      const pathAndHash = `${window.location.pathname || ''}${window.location.hash || ''}`;
      const isPrivilegedRoute =
        pathAndHash.includes('/admin') ||
        pathAndHash.includes('/merchant') ||
        pathAndHash.includes('/invite');

      if (!isPrivilegedRoute) {
        onAuthCallback({ user, profile: null });
        return;
      }

      try {
        const profile = await ensureOrLoadUserProfile(user);
        onAuthCallback({ user, profile });
      } catch (err) {
        console.warn('Could not verify user profile from Firestore server:', err);
        onAuthCallback({ user, profile: buildReadOnlyOfflineProfile(user, 'profile_verification_failed') });
      }
    });

    return { ok: true, firebaseConfig };
  } catch (err) {
    console.warn('Firebase initialization skipped or failed:', err);
    return { ok: false, error: err };
  }
}

/**
 * P0 Security Fix: Never return an active super_admin or market_admin role from client fallback.
 * When Firestore is unavailable or quota-exhausted, return a strictly read-only offline profile
 * (`serverVerified: false, isReadOnlyOffline: true, role: 'readonly_offline'`).
 */
export function buildReadOnlyOfflineProfile(user, reason = 'firestore_quota_or_offline') {
  if (!user || !user.uid) return null;
  return {
    uid: user.uid,
    email: user.email || '',
    displayName: (user.displayName || 'وضع القراءة فقط').slice(0, 120),
    role: 'readonly_offline',
    merchantId: '',
    merchantName: '',
    canPublishDirectly: false,
    inviteTokenUsed: '',
    status: 'offline_quota_readonly',
    serverVerified: false,
    isReadOnlyOffline: true,
    offlineReason: reason
  };
}

/**
 * P0 Security Fix: User authorization profiles are NEVER loaded from or stored in localStorage/sessionStorage.
 * Every privileged session MUST verify `/users/{user.uid}` directly from Firestore.
 */
export async function ensureOrLoadUserProfile(user) {
  if (!db || !user || !user.uid) return null;

  // Actively purge any legacy cached user_profile keys from browser storage
  try {
    sessionStorage.removeItem(`${FIRESTORE_CACHE_PREFIX}user_profile_${user.uid}`);
    localStorage.removeItem(`${FIRESTORE_CACHE_PREFIX}user_profile_${user.uid}`);
  } catch {
    // Ignore storage errors
  }

  if (checkQuotaCircuitBreaker()) {
    return buildReadOnlyOfflineProfile(user, 'quota_circuit_breaker_active');
  }

  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  let snap = null;
  try {
    snap = await getDoc(userRef);
    recordFirestoreReadTelemetry({ operation: 'get', docsReturned: snap.exists() ? 1 : 0, isAdminRuleProtected: false });
  } catch (err) {
    const classification = recordFirestoreErrorTelemetry(err);
    if (classification.shouldTripQuotaBreaker) {
      return buildReadOnlyOfflineProfile(user, 'quota_exhausted');
    }
    handleFirestoreError(err, OperationType.GET, userPath);
    return null;
  }

  if (snap && snap.exists()) {
    const data = snap.data();
    return {
      ...data,
      serverVerified: true
    };
  }

  // Bootstrap initial Super Admin atomically across /users/{uid} and /admins/{uid}
  if (user.emailVerified && user.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()) {
    const batch = writeBatch(db);
    const superProfile = {
      uid: user.uid,
      email: user.email,
      displayName: (user.displayName || 'Super Admin').slice(0, 120),
      role: 'super_admin',
      merchantId: '',
      merchantName: '',
      canPublishDirectly: true,
      inviteTokenUsed: 'BOOTSTRAPPED_SUPER_ADMIN',
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    const adminRecord = {
      uid: user.uid,
      email: user.email,
      role: 'super_admin',
      status: 'active',
      grantedByUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    batch.set(userRef, superProfile);
    batch.set(doc(db, 'admins', user.uid), adminRecord);

    try {
      await batch.commit();
      return {
        ...superProfile,
        serverVerified: true
      };
    } catch (err) {
      const classification = recordFirestoreErrorTelemetry(err);
      if (classification.shouldTripQuotaBreaker) {
        return buildReadOnlyOfflineProfile(user, 'quota_exhausted_during_bootstrap');
      }
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}+admins/${user.uid}`);
    }
  }

  return null;
}

function requestIdentityGisAccessToken() {
  return new Promise((resolve, reject) => {
    const gsiOauth = window.google?.accounts?.oauth2;
    const clientId = firebaseConfig?.oAuthClientId;
    if (!gsiOauth || !clientId) {
      reject(new Error('GIS OAuth client not ready'));
      return;
    }

    const tokenClient = gsiOauth.initTokenClient({
      client_id: clientId,
      scope: 'openid email profile',
      prompt: 'select_account',
      callback: response => {
        if (response.error) {
          reject(new Error(response.error_description || response.error));
          return;
        }
        resolve(response.access_token);
      },
      error_callback: err => {
        reject(new Error(err?.message || 'تم إلغاء نافذة تسجيل الدخول'));
      }
    });

    tokenClient.requestAccessToken();
  });
}

/**
 * Identity-only Google Sign-In (no broad cloud-platform or firebase scopes)
 */
export async function signInWithGoogle() {
  if (!auth) throw new Error('Firebase Auth is not initialized');
  try {
    const provider = new GoogleAuthProvider();
    provider.addScope('email');
    provider.addScope('profile');
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    const profile = await ensureOrLoadUserProfile(cred.user);
    return { user: cred.user, profile };
  } catch (err) {
    // Fallback for dynamic preview domains if `auth/unauthorized-domain` triggers
    if (
      String(err?.code || err?.message || '').includes('unauthorized-domain') &&
      window.google?.accounts?.oauth2 &&
      firebaseConfig?.oAuthClientId
    ) {
      const accessToken = await requestIdentityGisAccessToken();
      const credential = GoogleAuthProvider.credential(null, accessToken);
      const credResult = await signInWithCredential(auth, credential);
      const profile = await ensureOrLoadUserProfile(credResult.user);
      return { user: credResult.user, profile };
    }
    throw err;
  }
}

export async function signOutUser() {
  if (!auth) return;
  await signOut(auth);
}

export async function createInvitationRecord({
  email,
  role,
  merchantId = '',
  merchantName = '',
  canPublishDirectly = false
}) {
  if (!db || !auth?.currentUser) throw new Error('يرجى تسجيل الدخول كمشرف أولًا');

  const rand = Array.from(crypto.getRandomValues(new Uint8Array(9)))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
  const token = `INV_${Date.now().toString(36).toUpperCase()}_${rand.toUpperCase()}`;
  const path = `invites/${token}`;

  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@') || cleanEmail.length > 254) {
    throw new Error('البريد الإلكتروني المدعو غير صالح');
  }

  const cleanMerchantId = role === 'merchant' ? sanitizeFirestoreId(merchantId, 128) : '';
  const cleanMerchantName = role === 'merchant' ? String(merchantName || cleanMerchantId).trim().slice(0, 160) : '';

  const payload = {
    token,
    email: cleanEmail,
    role: role === 'market_admin' ? 'market_admin' : 'merchant',
    merchantId: cleanMerchantId,
    merchantName: cleanMerchantName,
    canPublishDirectly: role === 'market_admin' ? true : Boolean(canPublishDirectly),
    status: 'pending',
    createdByUid: auth.currentUser.uid,
    createdByEmail: auth.currentUser.email || '',
    claimedByUid: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  try {
    await setDoc(doc(db, 'invites', token), payload);
    return { token, ...payload };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function getInvitationByToken(token) {
  if (!db) throw new Error('قاعدة البيانات غير متصلة');
  const cleanToken = String(token || '').trim();
  const path = `invites/${cleanToken}`;
  try {
    const snap = await getDoc(doc(db, 'invites', cleanToken));
    recordFirestoreReadTelemetry({ operation: 'get', docsReturned: snap.exists() ? 1 : 0, isAdminRuleProtected: false });
    return snap.exists() ? snap.data() : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

/**
 * Atomic invite claiming via single Firestore writeBatch verified with getAfter()/existsAfter()
 */
export async function claimInvitationByToken(token) {
  if (!db || !auth?.currentUser) throw new Error('يرجى تسجيل الدخول بحساب Google أولًا');
  const user = auth.currentUser;
  if (!user.emailVerified) {
    throw new Error('يجب أن يكون البريد الإلكتروني لحساب Google موثقًا');
  }

  const cleanToken = String(token || '').trim();
  const invite = await getInvitationByToken(cleanToken);
  if (!invite) {
    throw new Error('رمز الدعوة غير موجود أو غير صالح');
  }
  if (invite.status !== 'pending') {
    throw new Error(`هذه الدعوة لم تعد متاحة أو تم استخدامها مسبقًا (الحالة: ${invite.status})`);
  }
  if ((user.email || '').toLowerCase() !== (invite.email || '').toLowerCase()) {
    throw new Error(`هذه الدعوة مخصصة للبريد (${invite.email}) بينما أنت مسجل بالحساب (${user.email})`);
  }

  const batch = writeBatch(db);
  const userRef = doc(db, 'users', user.uid);
  const inviteRef = doc(db, 'invites', cleanToken);

  const userPayload = {
    uid: user.uid,
    email: user.email,
    displayName: (user.displayName || user.email.split('@')[0] || 'مستخدم مدعو').slice(0, 120),
    role: invite.role,
    merchantId: invite.merchantId || '',
    merchantName: invite.merchantName || '',
    canPublishDirectly: Boolean(invite.canPublishDirectly),
    inviteTokenUsed: cleanToken,
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  batch.set(userRef, userPayload);
  batch.update(inviteRef, {
    status: 'accepted',
    claimedByUid: user.uid,
    updatedAt: serverTimestamp()
  });

  if (invite.role === 'market_admin') {
    batch.set(doc(db, 'admins', user.uid), {
      uid: user.uid,
      email: user.email,
      role: 'market_admin',
      status: 'active',
      grantedByUid: invite.createdByUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `atomic_invite_claim/${cleanToken}`);
  }

  return await ensureOrLoadUserProfile(user);
}

export async function listAllInvitations({ maxDocs = 50, forceRefresh = false } = {}) {
  if (!db) return [];
  if (!forceRefresh) {
    const cached = readLocalCache('admin_invites');
    if (Array.isArray(cached)) return cached;
  }
  if (checkQuotaCircuitBreaker()) return [];
  const path = 'invites';
  try {
    const q = query(collection(db, 'invites'), limit(Math.max(1, Math.min(200, Number(maxDocs) || 50))));
    const snap = await getDocs(q);
    recordFirestoreReadTelemetry({ operation: 'list', docsReturned: snap.size, isAdminRuleProtected: true });
    const list = [];
    snap.forEach(d => list.push(d.data()));
    writeLocalCache('admin_invites', list);
    return list;
  } catch (err) {
    const classification = recordFirestoreErrorTelemetry(err);
    if (classification.shouldTripQuotaBreaker) {
      return [];
    }
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function revokeInvitation(token) {
  if (!db) return;
  const path = `invites/${token}`;
  try {
    await deleteDoc(doc(db, 'invites', token));
    invalidateFirestoreLocalCache('admin_invites');
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function listAllUsers({ maxDocs = 50, forceRefresh = false } = {}) {
  if (!db) return [];
  if (!forceRefresh) {
    const cached = readLocalCache('admin_users');
    if (Array.isArray(cached)) return cached;
  }
  if (checkQuotaCircuitBreaker()) return [];
  const path = 'users';
  try {
    const q = query(collection(db, 'users'), limit(Math.max(1, Math.min(200, Number(maxDocs) || 50))));
    const snap = await getDocs(q);
    recordFirestoreReadTelemetry({ operation: 'list', docsReturned: snap.size, isAdminRuleProtected: true });
    const list = [];
    snap.forEach(d => list.push(d.data()));
    writeLocalCache('admin_users', list);
    return list;
  } catch (err) {
    const classification = recordFirestoreErrorTelemetry(err);
    if (classification.shouldTripQuotaBreaker) {
      return [];
    }
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

/**
 * Revoke or reactivate a user (Admin or Merchant) atomically across /users/{uid} and /admins/{uid}
 */
export async function setUserAccountStatus(targetUid, nextStatus) {
  if (!db || !auth?.currentUser) throw new Error('غير مصرح');
  const cleanStatus = nextStatus === 'revoked' ? 'revoked' : 'active';
  const userRef = doc(db, 'users', targetUid);
  const adminRef = doc(db, 'admins', targetUid);

  try {
    const [uSnap, aSnap] = await Promise.all([getDoc(userRef), getDoc(adminRef)]);
    firestoreReadStats.networkRequests += 1;
    firestoreReadStats.networkQueriesExecuted += 2;
    firestoreReadStats.networkDocumentsRead += (uSnap.exists() ? 1 : 0) + (aSnap.exists() ? 1 : 0);
    firestoreReadStats.billableDocumentReads += 2;
    if (!uSnap.exists()) throw new Error('المستخدم غير موجود');

    const batch = writeBatch(db);
    batch.update(userRef, {
      status: cleanStatus,
      updatedAt: serverTimestamp()
    });
    if (aSnap.exists()) {
      batch.update(adminRef, {
        status: cleanStatus,
        updatedAt: serverTimestamp()
      });
    }
    await batch.commit();
    invalidateFirestoreLocalCache('admin_users');
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function saveFirestoreMerchant(merchantData) {
  if (!db || !auth?.currentUser) throw new Error('غير مصرح');
  const cleanId = sanitizeFirestoreId(merchantData.id, 128);
  if (!cleanId) throw new Error('معرّف التاجر مطلوب');

  const path = `merchants/${cleanId}`;
  const docRef = doc(db, 'merchants', cleanId);
  const existingSnap = await getDoc(docRef);
  firestoreReadStats.networkRequests += 1;
  firestoreReadStats.networkQueriesExecuted += 1;
  firestoreReadStats.networkDocumentsRead += existingSnap.exists() ? 1 : 0;
  firestoreReadStats.billableDocumentReads += 1;

  const govText = Array.isArray(merchantData.governorates)
    ? merchantData.governorates.join(' | ')
    : String(merchantData.governoratesText || 'كل المحافظات');

  const payload = {
    id: cleanId,
    name: String(merchantData.name || cleanId).slice(0, 160),
    nameAr: String(merchantData.nameAr || merchantData.name || cleanId).slice(0, 160),
    category: String(merchantData.category || 'phones').slice(0, 64),
    website: String(merchantData.website || '').slice(0, 500),
    salesChannel: String(merchantData.salesChannel || (merchantData.website ? 'website' : 'offline_or_social')).slice(0, 64),
    governoratesText: govText.slice(0, 500),
    merchantType: String(merchantData.merchantType || 'retail_chain').slice(0, 64),
    parentMerchantId: String(merchantData.parentMerchantId || '').slice(0, 128),
    branchId: String(merchantData.branchId || '').slice(0, 128),
    status: merchantData.status || 'active',
    priceSource: String(merchantData.priceSource || 'merchant_portal').slice(0, 128),
    ownerUid: String(merchantData.ownerUid || auth.currentUser.uid).slice(0, 128),
    updatedByUid: auth.currentUser.uid,
    updatedAt: serverTimestamp()
  };

  try {
    if (existingSnap.exists()) {
      const existingData = existingSnap.data();
      await setDoc(docRef, {
        ...payload,
        createdAt: existingData.createdAt || serverTimestamp()
      });
    } else {
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp()
      });
    }
    invalidateFirestoreLocalCache('merchants');
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

const FIRESTORE_CACHE_PREFIX = 'pricehub_fs_cache_v1_';
const FIRESTORE_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

const firestoreReadStats = {
  sdkCalls: 0,
  networkRequests: 0,
  networkQueriesExecuted: 0,
  documentsReturned: 0,
  networkDocumentsRead: 0,
  estimatedClientDocumentReads: 0,
  estimatedRuleLookupReads: 0,
  estimatedTotalBillableReads: 0,
  billableDocumentReads: 0,
  cacheHits: 0,
  lastCacheSource: 'none',
  quotaExhausted: false,
  lastQuotaError: null,
  authOrPermissionErrors: 0,
  configOrQueryErrors: 0,
  lastAuthOrConfigError: null
};

export function getFirestoreReadMetrics() {
  return { ...firestoreReadStats };
}

function readLocalCache(key) {
  // Never allow caching user authorization profiles in browser storage
  if (String(key).startsWith('user_profile_')) return null;
  try {
    const raw = sessionStorage.getItem(FIRESTORE_CACHE_PREFIX + key) || localStorage.getItem(FIRESTORE_CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.savedAt !== 'number') return null;
    if (Date.now() - parsed.savedAt > FIRESTORE_CACHE_TTL_MS) return null;
    firestoreReadStats.sdkCalls += 1;
    firestoreReadStats.cacheHits += 1;
    firestoreReadStats.lastCacheSource = 'cache';
    return parsed.data;
  } catch {
    return null;
  }
}

function writeLocalCache(key, data) {
  if (String(key).startsWith('user_profile_')) return;
  try {
    const payload = JSON.stringify({ savedAt: Date.now(), data });
    sessionStorage.setItem(FIRESTORE_CACHE_PREFIX + key, payload);
    localStorage.setItem(FIRESTORE_CACHE_PREFIX + key, payload);
  } catch {
    // Ignore storage quota limits
  }
}

export function invalidateFirestoreLocalCache(key = null) {
  try {
    const keys = key
      ? [key]
      : ['catalog_variants', 'merchants', 'site_settings', 'site_settings_homepage', 'admin_invites', 'admin_users', 'offer_submissions', 'social_posts'];
    for (const k of keys) {
      sessionStorage.removeItem(FIRESTORE_CACHE_PREFIX + k);
      localStorage.removeItem(FIRESTORE_CACHE_PREFIX + k);
    }
  } catch {
    // Ignore
  }
}

export async function fetchLiveFirestoreMerchants({ forceRefresh = false, maxDocs = 100 } = {}) {
  if (!db) return [];
  if (!forceRefresh) {
    const cached = readLocalCache('merchants');
    if (Array.isArray(cached)) return cached;
  }
  if (checkQuotaCircuitBreaker()) return [];
  try {
    const allowedCats = new Set(['electronics', 'appliances', 'telecom', 'marketplace', 'phones']);
    const q = query(collection(db, 'merchants'), limit(Math.max(1, Math.min(200, Number(maxDocs) || 100))));
    const snap = await getDocs(q);
    recordFirestoreReadTelemetry({ operation: 'list', docsReturned: snap.size, isAdminRuleProtected: false });
    const list = [];
    snap.forEach(d => {
      const data = d.data();
      if (!allowedCats.has(data.category)) return;
      list.push({
        ...data,
        governorates: data.governoratesText
          ? data.governoratesText.split('|').map(s => s.trim()).filter(Boolean)
          : ['كل المحافظات']
      });
    });
    writeLocalCache('merchants', list);
    return list;
  } catch (err) {
    const classification = recordFirestoreErrorTelemetry(err);
    if (classification.shouldTripQuotaBreaker) {
      return [];
    }
    handleFirestoreError(err, OperationType.LIST, 'merchants');
    return [];
  }
}

export async function submitOfferForApproval(offerInput) {
  if (!db || !auth?.currentUser) throw new Error('يرجى تسجيل الدخول أولًا');
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(6)))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
  const submissionId = `SUB_${Date.now().toString(36).toUpperCase()}_${rand.toUpperCase()}`;
  const path = `offer_submissions/${submissionId}`;

  const payload = {
    submissionId,
    merchantId: sanitizeFirestoreId(offerInput.merchantId, 128),
    retailer: String(offerInput.retailer || offerInput.merchantId || '').slice(0, 160),
    submittedByUid: auth.currentUser.uid,
    submittedByEmail: auth.currentUser.email || '',
    category: String(offerInput.category || 'phones').slice(0, 64),
    title: String(offerInput.title || '').slice(0, 240),
    brand: String(offerInput.brand || 'Generic').slice(0, 80),
    model: String(offerInput.model || offerInput.title || '').slice(0, 120),
    storage: String(offerInput.storage || '').slice(0, 32),
    ram: String(offerInput.ram || '').slice(0, 32),
    condition: offerInput.condition || 'new',
    warranty: offerInput.warranty || 'local_official',
    cashPrice: Number(offerInput.cashPrice),
    shippingCost: Number(offerInput.shippingCost || 0),
    shippingNote: String(offerInput.shippingNote || '').slice(0, 200),
    installmentNote: String(offerInput.installmentNote || '').slice(0, 200),
    availability: offerInput.availability || 'in_stock',
    url: String(offerInput.url || '').slice(0, 600),
    region: String(offerInput.region || 'كل المحافظات').slice(0, 160),
    status: 'pending',
    reviewNote: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  try {
    await setDoc(doc(db, 'offer_submissions', submissionId), payload);
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listOfferSubmissions(isAdminUser, { maxDocs = 50, forceRefresh = false } = {}) {
  if (!db || !auth?.currentUser) return [];
  const cacheKey = isAdminUser ? 'offer_submissions' : `offer_submissions_${auth.currentUser.uid}`;
  if (!forceRefresh) {
    const cached = readLocalCache(cacheKey);
    if (Array.isArray(cached)) return cached;
  }
  if (checkQuotaCircuitBreaker()) return [];
  const path = 'offer_submissions';
  try {
    const maxLimit = Math.max(1, Math.min(200, Number(maxDocs) || 50));
    const q = isAdminUser
      ? query(collection(db, 'offer_submissions'), limit(maxLimit))
      : query(
          collection(db, 'offer_submissions'),
          where('submittedByUid', '==', auth.currentUser.uid),
          limit(maxLimit)
        );
    const snap = await getDocs(q);
    recordFirestoreReadTelemetry({ operation: 'list', docsReturned: snap.size, isAdminRuleProtected: true });
    const list = [];
    snap.forEach(d => list.push(d.data()));
    writeLocalCache(cacheKey, list);
    return list;
  } catch (err) {
    const classification = recordFirestoreErrorTelemetry(err);
    if (classification.shouldTripQuotaBreaker) {
      return [];
    }
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function updateOfferSubmissionStatus(submissionId, newStatus, reviewNote = '') {
  if (!db || !auth?.currentUser) throw new Error('غير مصرح');
  const path = `offer_submissions/${submissionId}`;
  try {
    const ref = doc(db, 'offer_submissions', submissionId);
    const snap = await getDoc(ref);
    recordFirestoreReadTelemetry({ operation: 'get', docsReturned: snap.exists() ? 1 : 0, isAdminRuleProtected: true });
    if (!snap.exists()) throw new Error('الطلب غير موجود');
    const existing = snap.data();
    await setDoc(ref, {
      ...existing,
      status: newStatus,
      reviewNote: String(reviewNote || '').slice(0, 300),
      updatedAt: serverTimestamp()
    });
    return existing;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/**
 * Publish isolated per-merchant offer documents to `/merchant_offers/{offerDocId}`
 * Used by both active direct-publish Merchants (only for their own merchantId) and Admins.
 */
export async function publishMerchantOffersToFirestore(variantsOrOffers, { ownerUidOverride = null } = {}) {
  if (!db || !auth?.currentUser) throw new Error('يرجى تسجيل الدخول أولًا');
  const uid = auth.currentUser.uid;
  const writtenIds = [];

  for (const entry of variantsOrOffers) {
    const offersList = Array.isArray(entry.offers) ? entry.offers : [entry];
    const variantKey = String(entry.variantKey || entry.id || entry.name || 'variant').slice(0, 200);
    const variantId = sanitizeFirestoreId(variantKey, 128);

    const writeOffer = async offer => {
      const merchantId = sanitizeFirestoreId(offer.merchantId || offer.retailer || 'merchant', 128);
      const sourceOfferId = String(offer.sourceOfferId || offer.offerId || offer.sku || offer.url || 'direct').slice(0, 200);
      const offerDocId = buildMerchantOfferDocId(variantId, merchantId, sourceOfferId);
      const path = `merchant_offers/${offerDocId}`;
      const ref = doc(db, 'merchant_offers', offerDocId);

      let existingSnap = null;
      try {
        existingSnap = await getDoc(ref);
      } catch {
        existingSnap = null;
      }

      const existingData = existingSnap && existingSnap.exists() ? existingSnap.data() : null;
      const rawPrice =
        offer.cashPrice !== null && offer.cashPrice !== undefined && !Number.isNaN(Number(offer.cashPrice))
          ? Number(offer.cashPrice)
          : offer.price !== null && offer.price !== undefined && !Number.isNaN(Number(offer.price))
            ? Number(offer.price)
            : 0;
      const incomingCashPrice = Math.min(10000000, Math.max(0, rawPrice));
      const checkedAtIso = String(offer.checkedAtIso || offer.checkedAt || new Date().toISOString()).slice(0, 64);
      const validAvail = ['in_stock', 'out_of_stock', 'verification_failed', 'price_unavailable'];
      let availability = validAvail.includes(offer.availability) ? offer.availability : 'in_stock';
      if (incomingCashPrice <= 0 && (availability === 'in_stock' || availability === 'out_of_stock')) {
        availability = 'price_unavailable';
      }

      const shippingKnown = offer.shippingKnown !== undefined
        ? Boolean(offer.shippingKnown)
        : typeof offer.shippingCost === 'number' && !Number.isNaN(offer.shippingCost);
      const shippingCost = shippingKnown ? Math.min(100000, Math.max(0, Number(offer.shippingCost))) : 0;

      let priceHistory = Array.isArray(existingData?.priceHistory)
        ? existingData.priceHistory.slice(-49)
        : Array.isArray(offer.priceHistory)
          ? offer.priceHistory.slice(-49)
          : [];

      const lastRecorded = priceHistory.length > 0 ? priceHistory[priceHistory.length - 1].cashPrice : null;
      if (incomingCashPrice > 0 && lastRecorded !== incomingCashPrice) {
        priceHistory.push({
          cashPrice: incomingCashPrice,
          checkedAt: checkedAtIso,
          availability
        });
      }
      if (priceHistory.length > 50) {
        priceHistory = priceHistory.slice(-50);
      }

      const safeUrl = typeof offer.url === 'string' && offer.url.startsWith('https://')
        ? offer.url.slice(0, 600)
        : 'https://pricehub-eg.web.app';
      const safeCondition = ['new', 'used', 'refurbished'].includes(entry.condition || offer.condition)
        ? (entry.condition || offer.condition)
        : 'new';
      const safeWarranty = ['local_official', 'international', 'store_warranty'].includes(entry.warranty || offer.warranty)
        ? (entry.warranty || offer.warranty)
        : 'local_official';

      const rawName = String(entry.name || offer.productName || offer.title || 'منتج').trim();
      const rawTitle = String(offer.title || entry.name || 'منتج').trim();

      const payload = {
        offerDocId,
        variantId,
        variantKey,
        merchantId,
        retailer: String(offer.retailer || merchantId).slice(0, 160),
        sellerId: String(offer.sellerId || '').slice(0, 128),
        sellerName: String(offer.sellerName || '').slice(0, 160),
        sourceOfferId,
        ownerUid: existingData?.ownerUid || ownerUidOverride || offer.ownerUid || uid,
        category: String(entry.category || offer.category || 'phones').slice(0, 64),
        productName: (rawName.length >= 2 ? rawName : 'منتج تقني').slice(0, 240),
        title: (rawTitle.length >= 2 ? rawTitle : 'عرض منتج').slice(0, 240),
        brand: String(entry.brand || offer.brand || 'Generic').slice(0, 80),
        model: String(entry.model || offer.model || offer.title || 'Model').slice(0, 120),
        modelSlug: String(entry.modelSlug || variantId).slice(0, 160),
        gtin: String(entry.gtin || offer.gtin || '').slice(0, 32),
        storage: String(entry.storage || offer.storage || '').slice(0, 32),
        ram: String(entry.ram || offer.ram || '').slice(0, 32),
        condition: safeCondition,
        warranty: safeWarranty,
        cashPrice: incomingCashPrice,
        shippingKnown,
        shippingCost,
        shippingNote: String(offer.shippingNote || (shippingKnown ? '' : 'تكلفة الشحن غير معروفة')).slice(0, 200),
        installmentNote: String(offer.installmentNote || '').slice(0, 200),
        availability,
        url: safeUrl,
        region: String(offer.region || 'كل المحافظات').slice(0, 160),
        checkedAtIso,
        priceHistory,
        isStale: Boolean(offer.isStale || false),
        staleReason: String(offer.staleReason || '').slice(0, 240),
        status: existingData?.status || 'published',
        updatedByUid: uid,
        createdAt: existingData?.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      try {
        await setDoc(ref, payload);
        writtenIds.push(offerDocId);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    };

    const CHUNK_SIZE = 6;
    for (let i = 0; i < offersList.length; i += CHUNK_SIZE) {
      await Promise.all(offersList.slice(i, i + CHUNK_SIZE).map(writeOffer));
    }
  }
  invalidateFirestoreLocalCache('catalog_variants');
  return writtenIds;
}

/**
 * Admin-only: Publish canonical variant metadata to `/catalog_variants/{variantId}` (no shared offers array!)
 * and write individual offers to `/merchant_offers/{offerDocId}`.
 */
export async function publishCatalogVariantsToFirestore(variantsArray, { onProgress = null } = {}) {
  if (!db || !auth?.currentUser) throw new Error('يرجى تسجيل الدخول أولًا');
  const uid = auth.currentUser.uid;
  const total = variantsArray.length;

  for (let i = 0; i < total; i++) {
    const v = variantsArray[i];
    const cat = String(v.category || 'phones').trim().toLowerCase();
    if (!['phones', 'electronics', 'appliances'].includes(cat) || v.brand === 'Town Team' || (v.name && v.name.includes('Town Team'))) {
      continue;
    }
    const rawKey = String(v.variantKey || v.id || v.name);
    const safeId = sanitizeFirestoreId(rawKey, 128);
    const path = `catalog_variants/${safeId}`;
    const ref = doc(db, 'catalog_variants', safeId);

    let existingSnap = null;
    try {
      existingSnap = await getDoc(ref);
    } catch {
      existingSnap = null;
    }

    const rawName = String(v.name || '').trim();
    const safeCondition = ['new', 'used', 'refurbished'].includes(v.condition) ? v.condition : 'new';
    const safeWarranty = ['local_official', 'international', 'store_warranty'].includes(v.warranty)
      ? v.warranty
      : 'local_official';

    const payload = {
      variantId: safeId,
      variantKey: rawKey.slice(0, 200),
      name: (rawName.length >= 2 ? rawName : 'منتج تقني').slice(0, 240),
      category: String(v.category || 'phones').slice(0, 64),
      brand: String(v.brand || 'Generic').slice(0, 80),
      model: String(v.model || v.name || 'Model').slice(0, 120),
      modelSlug: String(v.modelSlug || safeId).slice(0, 160),
      storage: String(v.storage || '').slice(0, 32),
      ram: String(v.ram || '').slice(0, 32),
      condition: safeCondition,
      warranty: safeWarranty,
      updatedByUid: uid,
      createdAt: existingSnap && existingSnap.exists() ? existingSnap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    try {
      await setDoc(ref, payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }

    if (Array.isArray(v.offers) && v.offers.length > 0) {
      await publishMerchantOffersToFirestore([v]);
    }

    if (typeof onProgress === 'function') {
      onProgress({ done: i + 1, total });
    }
  }
  invalidateFirestoreLocalCache('catalog_variants');
}

/**
 * Admin Migration Helper: Move any legacy `catalog_variants.offers` entries to isolated `/merchant_offers`
 * preserving all existing offers and priceHistory, then clean `catalog_variants` metadata.
 */
export async function migrateLegacyVariantOffersToMerchantOffers() {
  if (!db || !auth?.currentUser) throw new Error('غير مصرح');
  const snap = await getDocs(collection(db, 'catalog_variants'));
  let migratedVariants = 0;
  let migratedOffers = 0;

  for (const d of snap.docs) {
    const data = d.data();
    let legacyOffers = [];
    try {
      legacyOffers = typeof data.offers === 'string' ? JSON.parse(data.offers) : Array.isArray(data.offers) ? data.offers : [];
    } catch {
      legacyOffers = [];
    }

    if (legacyOffers.length > 0 || data.offers !== undefined) {
      if (legacyOffers.length > 0) {
        const ids = await publishMerchantOffersToFirestore([
          {
            variantKey: data.variantKey || data.variantId,
            name: data.name,
            category: data.category,
            brand: data.brand,
            model: data.model,
            modelSlug: data.modelSlug,
            storage: data.storage,
            ram: data.ram,
            condition: data.condition,
            warranty: data.warranty,
            offers: legacyOffers
          }
        ]);
        migratedOffers += ids.length;
      }

      await setDoc(doc(db, 'catalog_variants', d.id), {
        variantId: data.variantId || d.id,
        variantKey: data.variantKey || d.id,
        name: data.name,
        category: data.category,
        brand: data.brand,
        model: data.model,
        modelSlug: data.modelSlug || d.id,
        storage: data.storage || '',
        ram: data.ram || '',
        condition: data.condition || 'new',
        warranty: data.warranty || 'local_official',
        updatedByUid: auth.currentUser.uid,
        createdAt: data.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      migratedVariants += 1;
    }
  }

  invalidateFirestoreLocalCache('catalog_variants');
  return { migratedVariants, migratedOffers };
}

/**
 * Fetch live Firestore catalog combining canonical `/catalog_variants` and published `/merchant_offers`
 * Uses a 15-minute local TTL cache to protect Firebase Spark 50,000 daily read quota.
 */
export async function fetchLiveFirestoreCatalogVariants({ forceRefresh = false, maxDocs = 100 } = {}) {
  if (!db) return [];
  if (!forceRefresh) {
    const cached = readLocalCache('catalog_variants');
    if (Array.isArray(cached)) return cached;
  }
  if (checkQuotaCircuitBreaker()) return [];
  try {
    const maxLimit = Math.max(1, Math.min(300, Number(maxDocs) || 100));
    const validTechCategories = new Set(['phones', 'electronics', 'appliances']);
    const [varSnap, offSnap] = await Promise.all([
      getDocs(query(collection(db, 'catalog_variants'), limit(maxLimit))),
      getDocs(query(collection(db, 'merchant_offers'), where('status', '==', 'published'), limit(maxLimit * 2)))
    ]);

    recordFirestoreReadTelemetry({ operation: 'list', docsReturned: varSnap.size, isAdminRuleProtected: false });
    recordFirestoreReadTelemetry({ operation: 'list', docsReturned: offSnap.size, isAdminRuleProtected: false });

    const variantMap = new Map();
    varSnap.forEach(d => {
      const data = d.data();
      const cat = data.category || 'phones';
      if (!validTechCategories.has(cat) || data.brand === 'Town Team' || (data.name && data.name.includes('Town Team'))) {
        return;
      }
      const vKey = data.variantKey || data.variantId;
      let legacyOffers = [];
      try {
        legacyOffers = typeof data.offers === 'string' ? JSON.parse(data.offers) : Array.isArray(data.offers) ? data.offers : [];
      } catch {
        legacyOffers = [];
      }
      legacyOffers = legacyOffers.filter(o => o.retailer !== 'Town Team' && o.brand !== 'Town Team');
      variantMap.set(vKey, {
        id: vKey,
        variantKey: vKey,
        name: data.name,
        category: cat,
        brand: data.brand,
        model: data.model,
        modelSlug: data.modelSlug,
        gtin: data.gtin || null,
        storage: data.storage || null,
        ram: data.ram || null,
        condition: data.condition || 'new',
        warranty: data.warranty || 'local_official',
        offers: legacyOffers
      });
    });

    offSnap.forEach(d => {
      const o = d.data();
      const cat = o.category || 'phones';
      if (!validTechCategories.has(cat) || o.retailer === 'Town Team' || o.brand === 'Town Team' || (o.title && o.title.includes('Town Team'))) {
        return;
      }
      const vKey = o.variantKey || o.variantId;
      if (!variantMap.has(vKey)) {
        variantMap.set(vKey, {
          id: vKey,
          variantKey: vKey,
          name: o.productName || o.title,
          category: cat,
          brand: o.brand || 'Generic',
          model: o.model || o.title,
          modelSlug: o.modelSlug || o.variantId,
          gtin: o.gtin || null,
          storage: o.storage || null,
          ram: o.ram || null,
          condition: o.condition || 'new',
          warranty: o.warranty || 'local_official',
          offers: []
        });
      }
      const variant = variantMap.get(vKey);
      const mappedOffer = {
        offerDocId: o.offerDocId,
        offerId: o.sourceOfferId || o.offerDocId,
        merchantId: o.merchantId,
        retailer: o.retailer,
        sellerId: o.sellerId || null,
        sellerName: o.sellerName || null,
        title: o.title,
        cashPrice: o.cashPrice > 0 ? o.cashPrice : null,
        price: o.cashPrice > 0 ? o.cashPrice : null,
        shippingKnown: Boolean(o.shippingKnown),
        shippingCost: o.shippingKnown ? o.shippingCost : null,
        shippingNote: o.shippingNote || null,
        installmentNote: o.installmentNote || null,
        availability: o.availability,
        available: o.availability === 'in_stock',
        url: o.url,
        region: o.region,
        checkedAt: o.checkedAtIso,
        priceHistory: Array.isArray(o.priceHistory) ? o.priceHistory : [],
        isStale: Boolean(o.isStale),
        staleReason: o.staleReason || null
      };

      const existingIdx = variant.offers.findIndex(
        x => x.merchantId === mappedOffer.merchantId && String(x.offerId) === String(mappedOffer.offerId)
      );
      if (existingIdx >= 0) {
        variant.offers[existingIdx] = mappedOffer;
      } else {
        variant.offers.push(mappedOffer);
      }
    });

    const result = Array.from(variantMap.values()).filter(v =>
      validTechCategories.has(v.category) &&
      v.brand !== 'Town Team' &&
      v.offers.length > 0
    );
    writeLocalCache('catalog_variants', result);
    return result;
  } catch (err) {
    const classification = recordFirestoreErrorTelemetry(err);
    if (classification.shouldTripQuotaBreaker) {
      return [];
    }
    handleFirestoreError(err, OperationType.LIST, 'catalog_variants');
    return [];
  }
}

/**
 * Purge non-tech variants (like Town Team, fashion, grocery, beauty) from Firestore (Admin-only maintenance)
 */
export async function purgeNonTechCatalogVariants() {
  if (!db || !auth?.currentUser) return { deletedVariants: 0, deletedOffers: 0 };
  const validTechCategories = new Set(['phones', 'electronics', 'appliances']);
  let deletedVariants = 0;
  let deletedOffers = 0;

  try {
    const varSnap = await getDocs(query(collection(db, 'catalog_variants'), limit(150)));
    recordFirestoreReadTelemetry({ operation: 'list', docsReturned: varSnap.size, isAdminRuleProtected: true });
    const toDeleteVariants = [];
    varSnap.forEach(d => {
      const data = d.data();
      const cat = data.category || 'phones';
      if (!validTechCategories.has(cat) || data.brand === 'Town Team' || data.name?.includes('Town Team')) {
        toDeleteVariants.push(d.id);
      }
    });

    const toDeleteOffers = [];
    const offSnap = await getDocs(query(collection(db, 'merchant_offers'), limit(250)));
    recordFirestoreReadTelemetry({ operation: 'list', docsReturned: offSnap.size, isAdminRuleProtected: true });
    offSnap.forEach(d => {
      const data = d.data();
      const cat = data.category || 'phones';
      if (!validTechCategories.has(cat) || data.retailer === 'Town Team' || data.brand === 'Town Team' || data.title?.includes('Town Team')) {
        toDeleteOffers.push(d.id);
      }
    });

    for (const id of toDeleteVariants) {
      try {
        await deleteDoc(doc(db, 'catalog_variants', id));
        deletedVariants++;
      } catch {}
    }

    for (const id of toDeleteOffers) {
      try {
        await deleteDoc(doc(db, 'merchant_offers', id));
        deletedOffers++;
      } catch {}
    }

    const allowedMerchantCats = new Set(['electronics', 'appliances', 'telecom', 'marketplace', 'phones']);
    const merchSnap = await getDocs(query(collection(db, 'merchants'), limit(150)));
    recordFirestoreReadTelemetry({ operation: 'list', docsReturned: merchSnap.size, isAdminRuleProtected: true });
    for (const d of merchSnap.docs) {
      const data = d.data();
      if (!allowedMerchantCats.has(data.category)) {
        try {
          await deleteDoc(doc(db, 'merchants', d.id));
        } catch {}
      }
    }

    invalidateFirestoreLocalCache();
  } catch (err) {
    console.warn('[Firestore Clean] Non-fatal purge info:', err.message);
  }

  return { deletedVariants, deletedOffers };
}

/**
 * Dynamic Site Settings (`/site_settings/{settingId}`) — Admin-only Firestore read/write.
 * Note: Public visitors load `/site-settings.json` from Firebase Hosting CDN (0 Firestore reads).
 */
export async function fetchSiteSettings(settingId = 'homepage', { forceRefresh = false } = {}) {
  const cacheKey = `site_settings_${settingId}`;
  if (!forceRefresh) {
    const cached = readLocalCache(cacheKey);
    if (cached !== null) return cached;
  }
  if (!db || checkQuotaCircuitBreaker()) return null;
  try {
    const snap = await getDoc(doc(db, 'site_settings', settingId));
    recordFirestoreReadTelemetry({ operation: 'get', docsReturned: snap.exists() ? 1 : 0, isAdminRuleProtected: false });
    const data = snap.exists() ? snap.data() : {};
    writeLocalCache(cacheKey, data);
    return data;
  } catch (err) {
    const classification = recordFirestoreErrorTelemetry(err);
    if (classification.shouldTripQuotaBreaker) {
      return null;
    }
    handleFirestoreError(err, OperationType.GET, `site_settings/${settingId}`);
    return null;
  }
}

export async function saveSiteSettings(settingId, settingsPayload) {
  if (!db || !auth?.currentUser) throw new Error('غير مصرح — يرجى تسجيل الدخول كمشرف نشط');
  const cleanId = sanitizeFirestoreId(settingId, 64);
  const path = `site_settings/${cleanId}`;
  const payload = {
    settingId: cleanId,
    showSpotlight: settingsPayload.showSpotlight !== false,
    showCategoriesGrid: settingsPayload.showCategoriesGrid !== false,
    showLatestGrid: settingsPayload.showLatestGrid !== false,
    spotlightTitle: String(settingsPayload.spotlightTitle || 'أحدث عروض السوق المصري المرصودة').slice(0, 160),
    announcementBanner: String(settingsPayload.announcementBanner || '').slice(0, 300),
    featuredVariantKeys: Array.isArray(settingsPayload.featuredVariantKeys)
      ? settingsPayload.featuredVariantKeys.map(k => String(k).slice(0, 200)).slice(0, 12)
      : [],
    updatedByUid: auth.currentUser.uid,
    updatedAt: serverTimestamp()
  };

  try {
    await setDoc(doc(db, 'site_settings', cleanId), payload);
    writeLocalCache(`site_settings_${cleanId}`, payload);
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Social Media Marketing Center — Editorial Calendar & Social Posts (`/social_posts/{postId}`)
 * Strictly server-authorized Admin read/write (no unverified local write masquerading).
 */
export async function listSocialPosts({ maxDocs = 50, forceRefresh = false } = {}) {
  if (!db || !auth?.currentUser) return [];
  if (!forceRefresh) {
    const cached = readLocalCache('social_posts');
    if (Array.isArray(cached)) return cached;
  }
  if (checkQuotaCircuitBreaker()) return [];
  try {
    const q = query(collection(db, 'social_posts'), limit(Math.max(1, Math.min(200, Number(maxDocs) || 50))));
    const snap = await getDocs(q);
    recordFirestoreReadTelemetry({ operation: 'list', docsReturned: snap.size, isAdminRuleProtected: true });
    const list = [];
    snap.forEach(d => list.push(d.data()));
    const sorted = list.sort((a, b) => String(b.scheduledDate || '').localeCompare(String(a.scheduledDate || '')));
    writeLocalCache('social_posts', sorted);
    return sorted;
  } catch (err) {
    const classification = recordFirestoreErrorTelemetry(err);
    if (classification.shouldTripQuotaBreaker) {
      return [];
    }
    handleFirestoreError(err, OperationType.LIST, 'social_posts');
    return [];
  }
}

export async function saveSocialPost(postInput) {
  if (!db || !auth?.currentUser) throw new Error('يرجى تسجيل الدخول كمشرف نشط أولًا');
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(4)))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
  const postId = sanitizeFirestoreId(postInput.postId || `POST_${Date.now().toString(36).toUpperCase()}_${rand.toUpperCase()}`, 128);
  const path = `social_posts/${postId}`;

  const validStatuses = ['draft', 'review', 'approved', 'scheduled', 'exported'];
  const status = validStatuses.includes(postInput.status) ? postInput.status : 'draft';

  const safeTargetUrl = String(postInput.targetUrl || 'https://ossama-hashim.cv/apps/pricehub/').slice(0, 600);
  const payload = {
    postId,
    templateType: String(postInput.templateType || 'best_price_today').slice(0, 64),
    platform: String(postInput.platform || 'telegram').slice(0, 64),
    variantKey: String(postInput.variantKey || '').slice(0, 200),
    productName: (String(postInput.productName || 'منتج').trim().length >= 2 ? String(postInput.productName).trim() : 'منتج تقني').slice(0, 240),
    verifiedPriceEgp: Math.min(10000000, Math.max(0, Number(postInput.verifiedPriceEgp || 0))),
    retailer: String(postInput.retailer || '').slice(0, 160),
    captionText: (String(postInput.captionText || '').trim().length >= 5 ? String(postInput.captionText).trim() : 'منشور تسويقي PriceHub Egypt').slice(0, 3500),
    targetUrl: safeTargetUrl.startsWith('https://') ? safeTargetUrl : 'https://ossama-hashim.cv/apps/pricehub/',
    utmCampaign: String(postInput.utmCampaign || 'egypt_daily_deals').slice(0, 120),
    scheduledDate: String(postInput.scheduledDate || new Date().toISOString().slice(0, 16)).slice(0, 40),
    status,
    updatedByUid: auth.currentUser.uid,
    updatedByEmail: auth.currentUser.email || '',
    updatedAt: serverTimestamp()
  };

  try {
    await setDoc(doc(db, 'social_posts', postId), payload);
    invalidateFirestoreLocalCache('social_posts');
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteSocialPost(postId) {
  if (!db || !auth?.currentUser) throw new Error('غير مصرح');
  const cleanId = sanitizeFirestoreId(postId, 128);
  try {
    await deleteDoc(doc(db, 'social_posts', cleanId));
    invalidateFirestoreLocalCache('social_posts');
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `social_posts/${cleanId}`);
  }
}


