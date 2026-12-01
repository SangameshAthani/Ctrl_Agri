'use client';

import {
  createContext,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { WorkspaceRole } from '@/lib/navigation';

const ROLE_COOKIE_NAME = 'ctrl_agri_demo_role';
const ROLE_EVENT_NAME = 'ctrl-agri-role-change';

interface RoleContextValue {
  role: WorkspaceRole;
  setRole: (role: WorkspaceRole) => void;
}

const RoleContext = createContext<RoleContextValue>({
  role: 'farmer',
  setRole: () => {},
});

function readRoleCookie(): WorkspaceRole {
  if (typeof document === 'undefined') return 'farmer';
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${ROLE_COOKIE_NAME}=`));
  const value = match?.split('=')[1];
  if (value === 'expert' || value === 'admin' || value === 'farmer') {
    return value;
  }
  return 'farmer';
}

function subscribeRole(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(ROLE_EVENT_NAME, callback);
  return () => window.removeEventListener(ROLE_EVENT_NAME, callback);
}

export function RoleProvider({ children }: { children: ReactNode }) {
  const role = useSyncExternalStore(
    subscribeRole,
    readRoleCookie,
    () => 'farmer' as WorkspaceRole,
  );

  const setRole = (nextRole: WorkspaceRole) => {
    document.cookie = `${ROLE_COOKIE_NAME}=${nextRole}; path=/; SameSite=Lax`;
    window.dispatchEvent(new Event(ROLE_EVENT_NAME));
  };

  return (
    <RoleContext.Provider value={{ role, setRole }}>
      {children}
    </RoleContext.Provider>
  );
}

export function useDemoRole() {
  return useContext(RoleContext);
}
