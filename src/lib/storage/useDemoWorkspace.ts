'use client';

import { useSyncExternalStore } from 'react';
import {
  EMPTY_DEMO_STATE,
  loadDemoState,
  type DemoWorkspaceState,
  type StoreResult,
} from './demoStore';

const DEMO_STORE_EVENT = 'ctrl-agri-demo-store-change';
const SERVER_SNAPSHOT: StoreResult<DemoWorkspaceState> & { hydrated: boolean } =
  {
    ok: true,
    data: EMPTY_DEMO_STATE,
    hydrated: false,
  };

let cachedRaw: string | null | undefined;
let cachedSnapshot: (StoreResult<DemoWorkspaceState> & { hydrated: boolean }) | null =
  null;

function getClientSnapshot(): StoreResult<DemoWorkspaceState> & {
  hydrated: boolean;
} {
  if (typeof window === 'undefined') return SERVER_SNAPSHOT;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem('ctrl_agri_demo_workspace_v1');
  } catch {
    return {
      ok: false,
      error: 'Could not access browser local storage.',
      hydrated: true,
    };
  }
  if (cachedSnapshot && cachedRaw === raw) {
    return cachedSnapshot;
  }
  cachedRaw = raw;
  const res = loadDemoState();
  cachedSnapshot = { ...res, hydrated: true };
  return cachedSnapshot;
}

function subscribe(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(DEMO_STORE_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(DEMO_STORE_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

export function notifyDemoStoreChanged() {
  cachedRaw = undefined;
  cachedSnapshot = null;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(DEMO_STORE_EVENT));
    void import('@/lib/firebase/client')
      .then(({ auth, syncWorkspaceToFirestore }) => {
        if (auth.currentUser) {
          const current = loadDemoState();
          if (current.ok && current.data.profile) {
            return syncWorkspaceToFirestore(auth.currentUser, current.data);
          }
        }
        return undefined;
      })
      .catch((err) => {
        console.error('Background Firestore sync error:', err);
      });
  }
}

export function useDemoWorkspace() {
  return useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    () => SERVER_SNAPSHOT,
  );
}
