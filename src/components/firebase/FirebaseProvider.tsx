'use client';

import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Component,
  createContext,
  useContext,
  useEffect,
  useState,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import {
  auth,
  loadWorkspaceFromFirestore,
  signInWithGooglePopup,
  signOutFirebaseUser,
  subscribeToUserProfile,
  syncWorkspaceToFirestore,
  testConnection,
} from '@/lib/firebase/client';
import {
  EMPTY_DEMO_STATE,
  loadDemoState,
  saveDemoState,
} from '@/lib/storage/demoStore';
import { notifyDemoStoreChanged } from '@/lib/storage/useDemoWorkspace';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  syncing: boolean;
  syncError: string | null;
  lastSyncedAt: string | null;
  signInWithGoogle: () => Promise<User | null>;
  signOutUser: () => Promise<void>;
  syncWorkspaceNow: () => Promise<boolean>;
}

const FirebaseContext = createContext<FirebaseContextValue>({
  user: null,
  authReady: false,
  syncing: false,
  syncError: null,
  lastSyncedAt: null,
  signInWithGoogle: async () => null,
  signOutUser: async () => {},
  syncWorkspaceNow: async () => false,
});

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

class FirestoreErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Unexpected cloud sync error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('FirestoreErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-3xl p-4">
          <Alert
            tone="warning"
            title="Cloud Sync Temporarily Unavailable • ಕ್ಲೌಡ್ ಸಿಂಕ್ ತಾತ್ಕಾಲಿಕವಾಗಿ ಲಭ್ಯವಿಲ್ಲ"
          >
            <p className="text-sm text-stone-800">
              We could not reach the cloud database right now. Your farm data
              remains safely saved on your device and will sync when your
              connection is restored.
            </p>
            <p className="mt-1 text-xs text-stone-600">
              ಕ್ಲೌಡ್ ಡೇಟಾಬೇಸ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ನಿಮ್ಮ ಬೆಳೆ ಮಾಹಿತಿ ನಿಮ್ಮ ಸಾಧನದಲ್ಲಿ ಸುರಕ್ಷಿತವಾಗಿದೆ.
            </p>
            <div className="mt-3">
              <Button
                variant="outline"
                onClick={() =>
                  this.setState({ hasError: false, errorMessage: null })
                }
              >
                Continue • ಮುಂದುವರಿಸಿ
              </Button>
            </div>
          </Alert>
        </div>
      );
    }
    return this.props.children;
  }
}

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  useEffect(() => {
    void testConnection();

    const unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);

      if (!currentUser) {
        return;
      }

      setSyncing(true);
      setSyncError(null);
      try {
        const cloudData = await loadWorkspaceFromFirestore(currentUser);
        const localRes = loadDemoState();
        const localState = localRes.ok ? localRes.data : EMPTY_DEMO_STATE;

        if (cloudData && cloudData.profile) {
          const merged = {
            ...localState,
            profile: cloudData.profile,
            farms:
              cloudData.farms && cloudData.farms.length > 0
                ? cloudData.farms
                : localState.farms,
            cropCycles:
              cloudData.cropCycles && cloudData.cropCycles.length > 0
                ? cloudData.cropCycles
                : localState.cropCycles,
            scoutingVisits:
              cloudData.scoutingVisits && cloudData.scoutingVisits.length > 0
                ? cloudData.scoutingVisits
                : localState.scoutingVisits,
            onboardingCompleted: Boolean(
              cloudData.profile &&
                ((cloudData.cropCycles && cloudData.cropCycles.length > 0) ||
                  localState.cropCycles.length > 0),
            ),
            isDemoSample: false,
          };
          saveDemoState(merged);
          notifyDemoStoreChanged();
        } else if (localState.profile && !localState.isDemoSample) {
          // User already created a real profile locally; sync it to their newly signed-in account
          await syncWorkspaceToFirestore(currentUser, localState);
        } else {
          // Brand-new authenticated user: initialize a clean empty workspace with only their auth identity in onboardingDraft
          const cleanNewUserWorkspace = {
            ...EMPTY_DEMO_STATE,
            onboardingDraft: {
              step: 1 as const,
              profile: {
                name: currentUser.displayName || '',
                contactType: (currentUser.email ? 'email' : 'phone') as
                  | 'email'
                  | 'phone',
                contactValue:
                  currentUser.email || currentUser.phoneNumber || '',
                preferredLanguage: 'en',
              },
              savedAt: new Date().toISOString(),
            },
          };
          saveDemoState(cleanNewUserWorkspace);
          notifyDemoStoreChanged();
        }
        setLastSyncedAt(
          new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        );
      } catch (err) {
        setSyncError(
          err instanceof Error
            ? err.message
            : 'Unable to sync with cloud right now. Working offline.',
        );
      } finally {
        setSyncing(false);
      }
    });

    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    const unsubscribeProfile = subscribeToUserProfile(user, (cloudProfile) => {
      const current = loadDemoState();
      if (!current.ok) return;
      if (
        JSON.stringify(current.data.profile) !== JSON.stringify(cloudProfile)
      ) {
        saveDemoState({
          ...current.data,
          profile: cloudProfile,
        });
        notifyDemoStoreChanged();
      }
    });
    return () => unsubscribeProfile();
  }, [authReady, user]);

  async function signInWithGoogle(): Promise<User | null> {
    setSyncError(null);
    try {
      const signedInUser = await signInWithGooglePopup();
      return signedInUser;
    } catch (err) {
      setSyncError(
        err instanceof Error ? err.message : 'Google sign-in was cancelled.',
      );
      return null;
    }
  }

  async function signOutUser(): Promise<void> {
    setSyncError(null);
    await signOutFirebaseUser();
    setLastSyncedAt(null);
  }

  async function syncWorkspaceNow(): Promise<boolean> {
    if (!user) return false;
    setSyncing(true);
    setSyncError(null);
    try {
      const localRes = loadDemoState();
      if (!localRes.ok) return false;
      await syncWorkspaceToFirestore(user, localRes.data);
      setLastSyncedAt(
        new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      );
      return true;
    } catch (err) {
      setSyncError(
        err instanceof Error ? err.message : 'Failed to sync to Firestore.',
      );
      return false;
    } finally {
      setSyncing(false);
    }
  }

  return (
    <FirebaseContext.Provider
      value={{
        user,
        authReady,
        syncing,
        syncError,
        lastSyncedAt,
        signInWithGoogle,
        signOutUser,
        syncWorkspaceNow,
      }}
    >
      <FirestoreErrorBoundary>{children}</FirestoreErrorBoundary>
    </FirebaseContext.Provider>
  );
}

export function useFirebase() {
  return useContext(FirebaseContext);
}
