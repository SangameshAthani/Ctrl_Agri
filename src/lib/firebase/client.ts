'use client';

import { getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { ScoutingVisitRecord } from '@/lib/agronomy/scouting';
import type {
  CropCycleRecord,
  FarmerProfile,
  FarmRecord,
} from '@/lib/schemas/onboarding';
import type { DemoWorkspaceState } from '@/lib/storage/demoStore';
import {
  SUPPORTED_CROPS,
  type AreaUnit,
  type IrrigationMethod,
  type SoilType,
  type SupportedCrop,
} from '@/types/crop';
import firebaseConfig from '../../../firebase-applet-config.json';

const app =
  getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function testConnection(): Promise<void> {
  if (connectionTested || typeof window === 'undefined') return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

// Validation & Sanitization Constants synced verbatim with firebase-blueprint.json
const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const ALLOWED_LANGUAGES = ['en', 'hi', 'kn', 'mr', 'te', 'ta'] as const;
const ALLOWED_CROPS: readonly SupportedCrop[] = SUPPORTED_CROPS;
const ALLOWED_AREA_UNITS = ['acres', 'guntas', 'hectares'] as const;

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  if (cleaned.length >= 1 && ID_REGEX.test(cleaned)) {
    return cleaned;
  }
  return `${fallbackPrefix}-${Date.now().toString(36)}`;
}

function clampString(val: string | undefined, min: number, max: number, fallback: string): string {
  const trimmed = (val ?? '').trim();
  if (trimmed.length < min) return fallback.slice(0, max);
  return trimmed.slice(0, max);
}

export async function signInWithGooglePopup(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

export async function signOutFirebaseUser(): Promise<void> {
  await signOut(auth);
}

/**
 * Saves the current user's profile, farms, crop cycles, and scouting visits to Firestore
 * adhering strictly to the schema constraints and relational invariants in firestore.rules.
 */
export async function syncWorkspaceToFirestore(
  user: User,
  state: DemoWorkspaceState,
): Promise<void> {
  if (!state.profile) {
    return;
  }

  const uid = sanitizeId(user.uid, 'user');
  const userPath = `users/${uid}`;
  const profileSource: FarmerProfile = state.profile;

  const lang = ALLOWED_LANGUAGES.includes(
    profileSource.preferredLanguage as (typeof ALLOWED_LANGUAGES)[number],
  )
    ? profileSource.preferredLanguage
    : 'en';

  // 1. Upsert UserProfile (/users/{userId})
  try {
    const userRef = doc(db, 'users', uid);
    const existingSnap = await getDoc(userRef);
    if (!existingSnap.exists()) {
      await setDoc(userRef, {
        ownerId: uid,
        name: clampString(
          profileSource.name,
          2,
          80,
          user.displayName || 'Farmer',
        ),
        contactType: profileSource.contactType === 'email' ? 'email' : 'phone',
        contactValue: clampString(
          profileSource.contactValue,
          3,
          120,
          user.email || user.phoneNumber || 'account',
        ),
        village: clampString(profileSource.village, 2, 80, 'Field Location'),
        district: clampString(profileSource.district, 2, 80, 'District'),
        state: clampString(profileSource.state, 2, 80, 'State'),
        preferredLanguage: lang,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingData = existingSnap.data();
      await setDoc(userRef, {
        ownerId: uid,
        name: clampString(
          profileSource.name,
          2,
          80,
          user.displayName || 'Farmer',
        ),
        contactType: profileSource.contactType === 'email' ? 'email' : 'phone',
        contactValue: clampString(
          profileSource.contactValue,
          3,
          120,
          user.email || user.phoneNumber || 'account',
        ),
        village: clampString(profileSource.village, 2, 80, 'Field Location'),
        district: clampString(profileSource.district, 2, 80, 'District'),
        state: clampString(profileSource.state, 2, 80, 'State'),
        preferredLanguage: lang,
        createdAt: existingData.createdAt,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  // 2. Upsert Farms (/farms/{farmId})
  for (const farm of state.farms) {
    const farmDocId = sanitizeId(`${uid}_${farm.id}`, 'farm');
    const farmPath = `farms/${farmDocId}`;
    const safeArea =
      Number.isFinite(farm.area) && farm.area > 0 && farm.area <= 10000
        ? Number(farm.area)
        : 1;
    const safeUnit = ALLOWED_AREA_UNITS.includes(farm.areaUnit)
      ? farm.areaUnit
      : 'acres';

    try {
      const farmRef = doc(db, 'farms', farmDocId);
      const existingFarm = await getDoc(farmRef);
      if (!existingFarm.exists()) {
        await setDoc(farmRef, {
          ownerId: uid,
          name: clampString(farm.name, 2, 80, 'Main Farm'),
          area: safeArea,
          areaUnit: safeUnit,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(farmRef, {
          ownerId: uid,
          name: clampString(farm.name, 2, 80, 'Main Farm'),
          area: safeArea,
          areaUnit: safeUnit,
          createdAt: existingFarm.data().createdAt,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, farmPath);
    }
  }

  // 3. Upsert CropCycles (/cropCycles/{cycleId})
  for (const cycle of state.cropCycles) {
    const rawFarmId = cycle.farmId || state.farms[0]?.id;
    if (!rawFarmId) continue;

    const cycleDocId = sanitizeId(`${uid}_${cycle.id}`, 'cycle');
    const parentFarmId = sanitizeId(`${uid}_${rawFarmId}`, 'farm');
    const cyclePath = `cropCycles/${cycleDocId}`;
    const safeCrop = ALLOWED_CROPS.includes(cycle.crop) ? cycle.crop : 'tomato';
    const safeDate = DATE_REGEX.test(cycle.sowingDate)
      ? cycle.sowingDate
      : new Date().toISOString().slice(0, 10);

    try {
      const cycleRef = doc(db, 'cropCycles', cycleDocId);
      const existingCycle = await getDoc(cycleRef);
      if (!existingCycle.exists()) {
        await setDoc(cycleRef, {
          ownerId: uid,
          farmId: parentFarmId,
          crop: safeCrop,
          variety: clampString(cycle.variety, 0, 80, ''),
          sowingDate: safeDate,
          soilType: clampString(cycle.soilType, 0, 40, ''),
          irrigationMethod: clampString(cycle.irrigationMethod, 0, 40, ''),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const existingData = existingCycle.data();
        await setDoc(cycleRef, {
          ownerId: uid,
          farmId: existingData.farmId,
          crop: safeCrop,
          variety: clampString(cycle.variety, 0, 80, ''),
          sowingDate: safeDate,
          soilType: clampString(cycle.soilType, 0, 40, ''),
          irrigationMethod: clampString(cycle.irrigationMethod, 0, 40, ''),
          createdAt: existingData.createdAt,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, cyclePath);
    }
  }

  // 4. Upsert ScoutingVisits (/scoutingVisits/{visitId})
  for (const visit of state.scoutingVisits) {
    const rawCycleId = visit.cycleId || state.cropCycles[0]?.id;
    if (!rawCycleId) continue;

    const visitDocId = sanitizeId(`${uid}_${visit.id}`, 'visit');
    const parentCycleId = sanitizeId(`${uid}_${rawCycleId}`, 'cycle');
    const visitPath = `scoutingVisits/${visitDocId}`;
    const safeVisitDate = DATE_REGEX.test(visit.visitDate)
      ? visit.visitDate
      : new Date().toISOString().slice(0, 10);
    const safeCount =
      visit.validSampleCount >= 1 && visit.validSampleCount <= 6
        ? Math.round(visit.validSampleCount)
        : 1;
    const safeStatus =
      visit.analysisStatus === 'ai-analyzed' ? 'ai-analyzed' : 'not-connected';

    try {
      const visitRef = doc(db, 'scoutingVisits', visitDocId);
      const existingVisit = await getDoc(visitRef);
      if (!existingVisit.exists()) {
        await setDoc(visitRef, {
          ownerId: uid,
          cycleId: parentCycleId,
          visitDate: safeVisitDate,
          visitNotes: clampString(visit.visitNotes, 0, 500, ''),
          validSampleCount: safeCount,
          analysisStatus: safeStatus,
          expertReviewRequested: Boolean(visit.expertReviewRequested),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const existingData = existingVisit.data();
        await setDoc(visitRef, {
          ownerId: uid,
          cycleId: existingData.cycleId,
          visitDate: existingData.visitDate,
          visitNotes: clampString(visit.visitNotes, 0, 500, ''),
          validSampleCount: existingData.validSampleCount,
          analysisStatus: safeStatus,
          expertReviewRequested: Boolean(visit.expertReviewRequested),
          createdAt: existingData.createdAt,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, visitPath);
    }
  }
}

function stripUidPrefix(docId: string, uid: string): string {
  const prefix = `${uid}_`;
  return docId.startsWith(prefix) ? docId.slice(prefix.length) : docId;
}

/**
 * Loads the authenticated user's profile, farms, crop cycles, and scouting visits from Firestore.
 */
export async function loadWorkspaceFromFirestore(
  user: User,
): Promise<Partial<DemoWorkspaceState> | null> {
  const uid = sanitizeId(user.uid, 'user');
  let profile: FarmerProfile | null = null;

  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (!userSnap.exists()) {
      return null;
    }
    const d = userSnap.data();
    profile = {
      name: String(d.name ?? ''),
      contactType: d.contactType === 'email' ? 'email' : 'phone',
      contactValue: String(d.contactValue ?? ''),
      village: String(d.village ?? ''),
      district: String(d.district ?? ''),
      state: String(d.state ?? ''),
      preferredLanguage: String(d.preferredLanguage ?? 'en'),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  const farms: FarmRecord[] = [];
  try {
    const farmsSnap = await getDocs(
      query(collection(db, 'farms'), where('ownerId', '==', uid)),
    );
    farmsSnap.forEach((docSnap) => {
      const d = docSnap.data();
      farms.push({
        id: stripUidPrefix(docSnap.id, uid),
        name: String(d.name ?? 'Farm'),
        area: Number(d.area ?? 1),
        areaUnit: (d.areaUnit as AreaUnit) ?? 'acres',
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'farms');
  }

  const cropCycles: CropCycleRecord[] = [];
  try {
    const cyclesSnap = await getDocs(
      query(collection(db, 'cropCycles'), where('ownerId', '==', uid)),
    );
    cyclesSnap.forEach((docSnap) => {
      const d = docSnap.data();
      cropCycles.push({
        id: stripUidPrefix(docSnap.id, uid),
        farmId: stripUidPrefix(String(d.farmId ?? ''), uid),
        crop: (d.crop as SupportedCrop) ?? 'tomato',
        variety: d.variety ? String(d.variety) : undefined,
        sowingDate: String(
          d.sowingDate ?? new Date().toISOString().slice(0, 10),
        ),
        soilType: d.soilType ? (String(d.soilType) as SoilType) : undefined,
        irrigationMethod: d.irrigationMethod
          ? (String(d.irrigationMethod) as IrrigationMethod)
          : undefined,
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'cropCycles');
  }

  const scoutingVisits: ScoutingVisitRecord[] = [];
  try {
    const visitsSnap = await getDocs(
      query(collection(db, 'scoutingVisits'), where('ownerId', '==', uid)),
    );
    visitsSnap.forEach((docSnap) => {
      const d = docSnap.data();
      const count = Number(d.validSampleCount ?? 5);
      scoutingVisits.push({
        id: stripUidPrefix(docSnap.id, uid),
        cycleId: stripUidPrefix(String(d.cycleId ?? ''), uid),
        visitDate: String(d.visitDate ?? new Date().toISOString().slice(0, 10)),
        visitNotes: d.visitNotes ? String(d.visitNotes) : undefined,
        validSampleCount: count,
        analysisStatus:
          d.analysisStatus === 'ai-analyzed' ? 'ai-analyzed' : 'not-connected',
        expertReviewRequested: Boolean(d.expertReviewRequested),
        createdAt: new Date().toISOString(),
        samples: Array.from({ length: count }, (_, idx) => ({
          slot: idx + 1,
          status: 'ready' as const,
          fileName: `sample-${idx + 1}.jpg`,
          mimeType: 'image/jpeg',
        })),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'scoutingVisits');
  }

  return {
    profile,
    farms,
    cropCycles,
    scoutingVisits,
    onboardingCompleted: Boolean(profile && cropCycles.length > 0),
    isDemoSample: false,
  };
}

export function subscribeToUserProfile(
  user: User,
  onProfileData: (profile: FarmerProfile) => void,
): Unsubscribe {
  const uid = sanitizeId(user.uid, 'user');
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (docSnap) => {
      if (!docSnap.exists()) return;
      const d = docSnap.data();
      onProfileData({
        name: String(d.name ?? ''),
        contactType: d.contactType === 'email' ? 'email' : 'phone',
        contactValue: String(d.contactValue ?? ''),
        village: String(d.village ?? ''),
        district: String(d.district ?? ''),
        state: String(d.state ?? ''),
        preferredLanguage: String(d.preferredLanguage ?? 'en'),
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    },
  );
}
