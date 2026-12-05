'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/ui/AppShell';
import { LanguageSelector } from '@/components/ui/LanguageSelector';
import {
  clearDemoState,
  loadDemoState,
  saveDemoState,
  type DemoWorkspaceState,
} from '@/lib/storage/demoStore';
import {
  notifyDemoStoreChanged,
  useDemoWorkspace,
} from '@/lib/storage/useDemoWorkspace';
import { CROP_CATALOG } from '@/types/crop';
import { FarmerProfileSchema } from '@/lib/schemas/onboarding';
import { useFirebase } from '@/components/firebase/FirebaseProvider';
import { AgriFeatureIcon, getCropPhotoUrl } from '@/components/ui/CropVisuals';

type ProfileTab =
  | 'personal'
  | 'farm'
  | 'contact'
  | 'preferences'
  | 'language'
  | 'security';

const KARNATAKA_DISTRICTS = [
  { district: 'Mandya', lat: 12.5218, lng: 76.8951 },
  { district: 'Mysuru', lat: 12.2958, lng: 76.6394 },
  { district: 'Kolar', lat: 13.1362, lng: 78.1291 },
  { district: 'Chikkaballapur', lat: 13.4355, lng: 77.7315 },
  { district: 'Hassan', lat: 13.0033, lng: 76.1004 },
  { district: 'Belagavi', lat: 15.8497, lng: 74.4977 },
  { district: 'Dharwad', lat: 15.4589, lng: 75.0078 },
  { district: 'Haveri', lat: 14.7951, lng: 75.3991 },
  { district: 'Raichur', lat: 16.212, lng: 77.3439 },
  { district: 'Shivamogga', lat: 13.9299, lng: 75.5681 },
  { district: 'Tumakuru', lat: 13.3379, lng: 77.1173 },
  { district: 'Davanagere', lat: 14.4644, lng: 75.9218 },
];

export default function ProfilePage() {
  const router = useRouter();
  const snapshot = useDemoWorkspace();
  const storeState: DemoWorkspaceState | null = snapshot.ok ? snapshot.data : null;
  const { user, signOutUser, syncWorkspaceNow } = useFirebase();

  const [activeTab, setActiveTab] = useState<ProfileTab>('personal');
  const [isEditing, setIsEditing] = useState(false);

  const initialProfile = useMemo(() => {
    const res = loadDemoState();
    return res.ok ? res.data.profile : null;
  }, []);

  // Editable Profile Fields
  const [name, setName] = useState(() => initialProfile?.name || '');
  const [contactMethod, setContactMethod] = useState<'phone' | 'email'>(
    () => initialProfile?.contactType || 'phone'
  );
  const [contactValue, setContactValue] = useState(
    () => initialProfile?.contactValue || ''
  );
  const [village, setVillage] = useState(() => initialProfile?.village || '');
  const [district, setDistrict] = useState(() => initialProfile?.district || 'Mandya');
  const [state, setState] = useState(() => initialProfile?.state || 'Karnataka');
  const [lat, setLat] = useState(() =>
    initialProfile?.coordinates?.latitude !== undefined
      ? String(initialProfile.coordinates.latitude)
      : '12.5218'
  );
  const [lng, setLng] = useState(() =>
    initialProfile?.coordinates?.longitude !== undefined
      ? String(initialProfile.coordinates.longitude)
      : '76.8951'
  );

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  // Security / Change Password State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const startEditing = () => {
    if (storeState?.profile) {
      setName(storeState.profile.name);
      setContactMethod(storeState.profile.contactType);
      setContactValue(storeState.profile.contactValue);
      setVillage(storeState.profile.village);
      setDistrict(storeState.profile.district);
      setState(storeState.profile.state);
      setLat(
        storeState.profile.coordinates?.latitude !== undefined
          ? String(storeState.profile.coordinates.latitude)
          : '12.5218'
      );
      setLng(
        storeState.profile.coordinates?.longitude !== undefined
          ? String(storeState.profile.coordinates.longitude)
          : '76.8951'
      );
    }
    setIsEditing(true);
  };

  const handleSaveProfile = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!storeState || !storeState.profile) return;

    const parsed = FarmerProfileSchema.safeParse({
      name,
      contactType: contactMethod,
      contactValue,
      village,
      district,
      state,
      preferredLanguage: storeState.profile.preferredLanguage || 'en',
      coordinates:
        lat && lng
          ? {
              latitude: Number(lat),
              longitude: Number(lng),
              capturedAt: new Date().toISOString(),
            }
          : undefined,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || 'name');
        nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      setSavedBanner(null);
      return;
    }

    setErrors({});
    const nextState: DemoWorkspaceState = {
      ...storeState,
      profile: parsed.data,
    };

    saveDemoState(nextState);
    notifyDemoStoreChanged();
    if (user) {
      await syncWorkspaceNow();
    }
    setIsEditing(false);
    setSavedBanner('Farmer profile & farm preferences saved.');
    setTimeout(() => setSavedBanner(null), 4000);
  };

  const handleCancelEdit = () => {
    if (storeState?.profile) {
      setName(storeState.profile.name);
      setContactMethod(storeState.profile.contactType);
      setContactValue(storeState.profile.contactValue);
      setVillage(storeState.profile.village);
      setDistrict(storeState.profile.district);
      setState(storeState.profile.state);
      setLat(
        storeState.profile.coordinates?.latitude !== undefined
          ? String(storeState.profile.coordinates.latitude)
          : '12.5218'
      );
      setLng(
        storeState.profile.coordinates?.longitude !== undefined
          ? String(storeState.profile.coordinates.longitude)
          : '76.8951'
      );
    }
    setErrors({});
    setIsEditing(false);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordStatus(null);

    if (!currentPassword || !newPassword || !confirmNewPassword) {
      setPasswordStatus({
        type: 'error',
        message: 'Please fill in your current password and new password fields.',
      });
      return;
    }

    if (newPassword.length < 8 || !/[a-zA-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setPasswordStatus({
        type: 'error',
        message: 'New password must be at least 8 characters and include letters and numbers.',
      });
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setPasswordStatus({
        type: 'error',
        message: 'New password and confirmation do not match.',
      });
      return;
    }

    setIsChangingPassword(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword: confirmNewPassword,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setPasswordStatus({
          type: 'error',
          message: data.error || 'Unable to change password. Please verify your current password.',
        });
      } else {
        setPasswordStatus({
          type: 'success',
          message: data.message || 'Your password has been updated.',
        });
        setCurrentPassword('');
        setNewPassword('');
        setConfirmNewPassword('');
      }
    } catch {
      setPasswordStatus({
        type: 'error',
        message: 'Network error while updating password. Please try again.',
      });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleSignOutAll = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network error during logout
    }
    if (user) {
      await signOutUser();
    }
    router.push('/sign-in');
  };

  const handleResetWorkspace = () => {
    clearDemoState();
    notifyDemoStoreChanged();
    router.push('/create-account');
  };

  const totalArea = useMemo(() => {
    if (!storeState) return 0;
    return storeState.farms.reduce((sum, f) => sum + (Number(f.area) || 0), 0);
  }, [storeState]);

  if (!storeState) {
    return (
      <AppShell>
        <div className="py-12 text-center text-sm font-bold text-[#526652]">
          Loading farmer profile...
        </div>
      </AppShell>
    );
  }

  if (!storeState.profile) {
    return (
      <AppShell>
        <div className="max-w-xl mx-auto bg-white rounded-3xl border border-[#D5E3D5] p-8 text-center shadow-lg my-6">
          <div className="w-16 h-16 rounded-2xl bg-[#E8F5E9] text-[#1B5E20] flex items-center justify-center mx-auto mb-4">
            <AgriFeatureIcon type="profile" className="w-8 h-8" />
          </div>
          <h1 className="text-xl font-black text-[#1A2E1A] mb-2">No Active Farmer Profile</h1>
          <p className="text-sm text-[#526652] mb-6">
            Sign in to your existing Ctrl_Agri account or complete the 3-step onboarding setup to access your profile dashboard.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/sign-in"
              className="px-6 py-3.5 bg-[#1B5E20] hover:bg-[#144718] text-white font-extrabold rounded-2xl text-xs shadow-sm"
            >
              Sign In
            </Link>
            <Link
              href="/create-account"
              className="px-6 py-3.5 bg-[#E8F5E9] hover:bg-[#C8E6C9] text-[#1B5E20] font-extrabold rounded-2xl text-xs"
            >
              Create Farm Account →
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  const tabs: {
    id: ProfileTab;
    label: string;
    icon: 'profile' | 'farm' | 'location' | 'info' | 'shield' | 'crop';
  }[] = [
    { id: 'personal', label: 'Personal Details', icon: 'profile' },
    { id: 'farm', label: 'Farm Information', icon: 'farm' },
    { id: 'contact', label: 'Contact Info', icon: 'location' },
    { id: 'preferences', label: 'Location & GPS', icon: 'crop' },
    { id: 'language', label: 'Language', icon: 'info' },
    { id: 'security', label: 'Security Settings', icon: 'shield' },
  ];

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto space-y-6 pb-8">
        {/* 1. PROFILE HEADER BANNER */}
        <div className="relative rounded-3xl overflow-hidden bg-white border border-[#D5E3D5] shadow-lg">
          {/* Agricultural Canopy Cover */}
          <div className="relative h-36 sm:h-44 bg-[#1B5E20] overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/agri/hero_farm_canopy.jpg"
              alt="Farm canopy header"
              className="w-full h-full object-cover opacity-45"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D3311]/90 via-[#1B5E20]/55 to-transparent" />
            <div className="absolute top-4 right-4 flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold bg-black/35 backdrop-blur-md text-white px-3.5 py-1.5 rounded-full border border-white/20">
                <span className="w-2 h-2 rounded-full bg-[#81C784]" />
                {user ? 'Cloud Synced Profile' : 'Active Farm Workspace'}
              </span>
            </div>
          </div>

          {/* Farmer Avatar + Identity + Edit Action */}
          <div className="px-6 sm:px-8 pb-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-14 relative z-10">
              <div className="flex flex-col sm:flex-row sm:items-end gap-4">
                <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-3xl border-4 border-white shadow-lg overflow-hidden bg-[#E8F5E9] shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/agri/farmer_avatar_portrait.jpg"
                    alt={storeState.profile.name}
                    className="w-full h-full object-cover"
                  />
                  <span
                    title="Verified Farmer Account"
                    className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full bg-[#1B5E20] text-white border-2 border-white flex items-center justify-center text-xs font-black"
                  >
                    ✓
                  </span>
                </div>

                <div className="pt-1 sm:pb-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl sm:text-3xl font-black text-[#1A2E1A] tracking-tight">
                      {storeState.profile.name}
                    </h1>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-[#E8F5E9] text-[#1B5E20] border border-[#C8E6C9]">
                      Primary Farmer
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-[#526652] mt-1.5">
                    <span className="inline-flex items-center gap-1.5">
                      <AgriFeatureIcon type="location" className="w-4 h-4 text-[#1B5E20]" />
                      {storeState.profile.village}, {storeState.profile.district},{' '}
                      {storeState.profile.state}
                    </span>
                    <span>•</span>
                    <span>{storeState.profile.contactValue}</span>
                  </div>
                </div>
              </div>

              {/* Edit Profile Toggle Button */}
              <div className="flex items-center gap-2.5 self-start sm:self-end">
                {!isEditing ? (
                  <button
                    type="button"
                    onClick={startEditing}
                    className="px-5 py-3 rounded-2xl bg-[#1B5E20] hover:bg-[#144718] text-white text-xs font-extrabold shadow-sm transition-all active:scale-[0.98] flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2.2}
                        d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                      />
                    </svg>
                    <span>Edit Profile</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="px-4 py-3 rounded-2xl bg-[#F4F8F4] hover:bg-[#E8F5E9] text-[#1A2E1A] text-xs font-extrabold border border-[#D5E3D5]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveProfile()}
                      className="px-5 py-3 rounded-2xl bg-[#1B5E20] hover:bg-[#144718] text-white text-xs font-extrabold shadow-sm"
                    >
                      Save Changes
                    </button>
                  </>
                )}
              </div>
            </div>

            {savedBanner && (
              <div
                role="status"
                className="mt-4 p-3.5 rounded-2xl bg-[#E8F5E9] border border-[#81C784] text-[#1B5E20] text-xs font-extrabold flex items-center gap-2"
              >
                <span>✓</span>
                <span>{savedBanner}</span>
              </div>
            )}
          </div>
        </div>

        {/* 2. VISUAL KPI CARDS (Strictly Real Existing Data) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-white rounded-3xl p-5 border border-[#D5E3D5] shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#E8F5E9] text-[#1B5E20] flex items-center justify-center shrink-0">
              <AgriFeatureIcon type="crop" className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#526652]">
                Registered Crops
              </p>
              <p className="text-2xl font-black text-[#1A2E1A]">
                {storeState.cropCycles.length}
              </p>
              <p className="text-[11px] font-semibold text-[#2E7D32]">Active crop cycles</p>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-5 border border-[#D5E3D5] shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#E8F5E9] text-[#1B5E20] flex items-center justify-center shrink-0">
              <AgriFeatureIcon type="farm" className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#526652]">
                Farm Plots
              </p>
              <p className="text-2xl font-black text-[#1A2E1A]">
                {storeState.farms.length}{' '}
                <span className="text-xs font-bold text-[#526652]">({totalArea.toFixed(1)} ac)</span>
              </p>
              <p className="text-[11px] font-semibold text-[#2E7D32]">Mapped farm area</p>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-5 border border-[#D5E3D5] shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#E8F5E9] text-[#1B5E20] flex items-center justify-center shrink-0">
              <AgriFeatureIcon type="camera" className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#526652]">
                Field Visits
              </p>
              <p className="text-2xl font-black text-[#1A2E1A]">
                {storeState.scoutingVisits.length}
              </p>
              <p className="text-[11px] font-semibold text-[#2E7D32]">Plant scans recorded</p>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-5 border border-[#D5E3D5] shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#E8F5E9] text-[#1B5E20] flex items-center justify-center shrink-0">
              <AgriFeatureIcon type="shield" className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#526652]">
                Account Status
              </p>
              <p className="text-base font-black text-[#1B5E20]">
                {user ? 'Cloud Synced' : 'Verified Local'}
              </p>
              <p className="text-[11px] font-semibold text-[#526652]">
                {user ? user.email : 'Device storage active'}
              </p>
            </div>
          </div>
        </div>

        {/* 3. SEGMENTED SECTION TABS */}
        <div className="bg-white rounded-3xl border border-[#D5E3D5] p-2 shadow-sm overflow-x-auto">
          <div className="flex items-center gap-1.5 min-w-max">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold transition-all flex items-center gap-2 ${
                    active
                      ? 'bg-[#1B5E20] text-white shadow-sm'
                      : 'text-[#3A4D3A] hover:bg-[#F4F8F4]'
                  }`}
                >
                  <AgriFeatureIcon type={tab.icon} className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. ORGANIZED PROFILE SECTIONS */}
        <div className="bg-white rounded-3xl border border-[#D5E3D5] p-6 sm:p-8 shadow-sm">
          {/* TAB 1: PERSONAL DETAILS */}
          {activeTab === 'personal' && (
            <form onSubmit={handleSaveProfile} className="space-y-6">
              <div className="flex items-center justify-between border-b border-[#E2ECE2] pb-4">
                <div>
                  <h2 className="text-lg font-black text-[#1A2E1A]">Personal Details</h2>
                  <p className="text-xs text-[#526652]">
                    Your farmer identity and registered account metadata.
                  </p>
                </div>
                {!isEditing && (
                  <button
                    type="button"
                    onClick={startEditing}
                    className="text-xs font-extrabold text-[#1B5E20] bg-[#E8F5E9] hover:bg-[#C8E6C9] px-3.5 py-2 rounded-xl"
                  >
                    Edit Details
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-extrabold text-[#526652] uppercase tracking-wider mb-1.5">
                    Farmer Full Name
                  </label>
                  <input
                    type="text"
                    disabled={!isEditing}
                    value={isEditing ? name : storeState.profile.name}
                    onChange={(e) => setName(e.target.value)}
                    className={`w-full px-4 py-3.5 rounded-2xl border text-sm font-bold ${
                      isEditing
                        ? 'bg-white border-[#1B5E20] text-[#1A2E1A] focus:ring-4 focus:ring-[#1B5E20]/15 focus:outline-none'
                        : 'bg-[#F4F8F4] border-[#D5E3D5] text-[#1A2E1A]'
                    }`}
                  />
                  {errors.name && (
                    <p className="text-xs font-bold text-[#C62828] mt-1">{errors.name}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#526652] uppercase tracking-wider mb-1.5">
                    Account Role
                  </label>
                  <div className="px-4 py-3.5 rounded-2xl border border-[#D5E3D5] bg-[#F4F8F4] text-sm font-bold text-[#1B5E20] flex items-center justify-between">
                    <span>Farmer / Primary Farm Owner</span>
                    <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-md bg-[#E8F5E9] border border-[#C8E6C9]">
                      Verified
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#526652] uppercase tracking-wider mb-1.5">
                    Cloud Account Link
                  </label>
                  <div className="px-4 py-3.5 rounded-2xl border border-[#D5E3D5] bg-[#F4F8F4] text-xs font-bold text-[#3A4D3A] truncate">
                    {user ? `${user.email || user.uid}` : 'Local Device Workspace'}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#526652] uppercase tracking-wider mb-1.5">
                    Home District
                  </label>
                  <div className="px-4 py-3.5 rounded-2xl border border-[#D5E3D5] bg-[#F4F8F4] text-sm font-bold text-[#3A4D3A]">
                    {storeState.profile.district}, {storeState.profile.state}
                  </div>
                </div>
              </div>

              {isEditing && (
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="px-5 py-3 rounded-2xl bg-[#F4F8F4] text-[#1A2E1A] text-xs font-extrabold border border-[#D5E3D5]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-3 rounded-2xl bg-[#1B5E20] hover:bg-[#144718] text-white text-xs font-extrabold shadow-sm"
                  >
                    Save Personal Details
                  </button>
                </div>
              )}
            </form>
          )}

          {/* TAB 2: FARM INFORMATION */}
          {activeTab === 'farm' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2ECE2] pb-4">
                <div>
                  <h2 className="text-lg font-black text-[#1A2E1A]">
                    Registered Farms & Active Crops
                  </h2>
                  <p className="text-xs text-[#526652]">
                    All plots and crop cycles linked to your farmer profile.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href="/farms"
                    className="px-4 py-2 rounded-xl bg-[#E8F5E9] hover:bg-[#C8E6C9] text-[#1B5E20] text-xs font-extrabold"
                  >
                    Manage Farms →
                  </Link>
                  <Link
                    href="/crop-cycles"
                    className="px-4 py-2 rounded-xl bg-[#1B5E20] hover:bg-[#144718] text-white text-xs font-extrabold"
                  >
                    Crop Cycles →
                  </Link>
                </div>
              </div>

              {/* Farm Plots */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {storeState.farms.map((farm) => (
                  <div
                    key={farm.id}
                    className="p-5 rounded-2xl bg-[#F9FBF9] border border-[#D5E3D5] flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-[#E8F5E9] text-[#1B5E20]">
                        Farm Plot
                      </span>
                      <h3 className="text-base font-black text-[#1A2E1A]">{farm.name}</h3>
                      <p className="text-xs font-bold text-[#526652]">
                        {storeState.profile?.village}, {storeState.profile?.district}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-xl font-black text-[#1B5E20]">{farm.area}</span>
                      <span className="block text-[11px] font-bold text-[#526652] uppercase">
                        {farm.areaUnit}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Active Crop Cycles */}
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#526652] mb-3">
                  Registered Crop Cycles ({storeState.cropCycles.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {storeState.cropCycles.map((cycle) => {
                    const cropMeta = CROP_CATALOG.find((c) => c.id === cycle.crop);
                    return (
                      <div
                        key={cycle.id}
                        className="p-4 rounded-2xl border border-[#D5E3D5] bg-white flex items-center gap-3.5"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={getCropPhotoUrl(cycle.crop)}
                          alt={cropMeta?.label || cycle.crop}
                          className="w-14 h-14 rounded-2xl object-cover border border-[#D5E3D5] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-black text-[#1A2E1A] truncate">
                              {cropMeta?.label || cycle.crop}
                            </p>
                            <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#E8F5E9] text-[#1B5E20]">
                              Active
                            </span>
                          </div>
                          <p className="text-xs font-bold text-[#2E7D32]">
                            {cropMeta?.category || 'Crop Cycle'}
                          </p>
                          <p className="text-[11px] font-semibold text-[#526652] mt-0.5">
                            Sown: {cycle.sowingDate}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: CONTACT INFORMATION */}
          {activeTab === 'contact' && (
            <form onSubmit={handleSaveProfile} className="space-y-6">
              <div className="flex items-center justify-between border-b border-[#E2ECE2] pb-4">
                <div>
                  <h2 className="text-lg font-black text-[#1A2E1A]">Contact Information</h2>
                  <p className="text-xs text-[#526652]">
                    Used for sign-in, password recovery, and critical crop weather alerts.
                  </p>
                </div>
                {!isEditing && (
                  <button
                    type="button"
                    onClick={startEditing}
                    className="text-xs font-extrabold text-[#1B5E20] bg-[#E8F5E9] hover:bg-[#C8E6C9] px-3.5 py-2 rounded-xl"
                  >
                    Edit Contact
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-extrabold text-[#526652] uppercase tracking-wider mb-1.5">
                    Preferred Contact Channel
                  </label>
                  <select
                    disabled={!isEditing}
                    value={isEditing ? contactMethod : storeState.profile.contactType}
                    onChange={(e) => setContactMethod(e.target.value as 'phone' | 'email')}
                    className={`w-full px-4 py-3.5 rounded-2xl border text-sm font-bold ${
                      isEditing
                        ? 'bg-white border-[#1B5E20] text-[#1A2E1A]'
                        : 'bg-[#F4F8F4] border-[#D5E3D5] text-[#1A2E1A]'
                    }`}
                  >
                    <option value="phone">Mobile Phone (+91)</option>
                    <option value="email">Email Address</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#526652] uppercase tracking-wider mb-1.5">
                    {(isEditing ? contactMethod : storeState.profile.contactType) === 'phone'
                      ? 'Registered Mobile Number'
                      : 'Registered Email'}
                  </label>
                  <input
                    type="text"
                    disabled={!isEditing}
                    value={isEditing ? contactValue : storeState.profile.contactValue}
                    onChange={(e) => setContactValue(e.target.value)}
                    className={`w-full px-4 py-3.5 rounded-2xl border text-sm font-bold ${
                      isEditing
                        ? 'bg-white border-[#1B5E20] text-[#1A2E1A]'
                        : 'bg-[#F4F8F4] border-[#D5E3D5] text-[#1A2E1A]'
                    }`}
                  />
                  {errors.contactValue && (
                    <p className="text-xs font-bold text-[#C62828] mt-1">{errors.contactValue}</p>
                  )}
                </div>
              </div>

              {isEditing && (
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="px-5 py-3 rounded-2xl bg-[#F4F8F4] text-[#1A2E1A] text-xs font-extrabold border border-[#D5E3D5]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-3 rounded-2xl bg-[#1B5E20] hover:bg-[#144718] text-white text-xs font-extrabold shadow-sm"
                  >
                    Save Contact Info
                  </button>
                </div>
              )}
            </form>
          )}

          {/* TAB 4: LOCATION & GPS PREFERENCES */}
          {activeTab === 'preferences' && (
            <form onSubmit={handleSaveProfile} className="space-y-6">
              <div className="flex items-center justify-between border-b border-[#E2ECE2] pb-4">
                <div>
                  <h2 className="text-lg font-black text-[#1A2E1A]">
                    Location & Weather Coordinates
                  </h2>
                  <p className="text-xs text-[#526652]">
                    Controls Open-Meteo rainfall forecasts and spray safety advisories.
                  </p>
                </div>
                {!isEditing && (
                  <button
                    type="button"
                    onClick={startEditing}
                    className="text-xs font-extrabold text-[#1B5E20] bg-[#E8F5E9] hover:bg-[#C8E6C9] px-3.5 py-2 rounded-xl"
                  >
                    Edit Location
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-extrabold text-[#526652] uppercase tracking-wider mb-1.5">
                    Village / Town
                  </label>
                  <input
                    type="text"
                    disabled={!isEditing}
                    value={isEditing ? village : storeState.profile.village}
                    onChange={(e) => setVillage(e.target.value)}
                    className={`w-full px-4 py-3.5 rounded-2xl border text-sm font-bold ${
                      isEditing
                        ? 'bg-white border-[#1B5E20] text-[#1A2E1A]'
                        : 'bg-[#F4F8F4] border-[#D5E3D5] text-[#1A2E1A]'
                    }`}
                  />
                  {errors.village && (
                    <p className="text-xs font-bold text-[#C62828] mt-1">{errors.village}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#526652] uppercase tracking-wider mb-1.5">
                    District
                  </label>
                  <select
                    disabled={!isEditing}
                    value={isEditing ? district : storeState.profile.district}
                    onChange={(e) => {
                      const found = KARNATAKA_DISTRICTS.find(
                        (d) => d.district === e.target.value
                      );
                      setDistrict(e.target.value);
                      if (found) {
                        setLat(String(found.lat));
                        setLng(String(found.lng));
                      }
                    }}
                    className={`w-full px-4 py-3.5 rounded-2xl border text-sm font-bold ${
                      isEditing
                        ? 'bg-white border-[#1B5E20] text-[#1A2E1A]'
                        : 'bg-[#F4F8F4] border-[#D5E3D5] text-[#1A2E1A]'
                    }`}
                  >
                    {KARNATAKA_DISTRICTS.map((d) => (
                      <option key={d.district} value={d.district}>
                        {d.district}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#526652] uppercase tracking-wider mb-1.5">
                    Latitude
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    disabled={!isEditing}
                    value={
                      isEditing
                        ? lat
                        : storeState.profile.coordinates?.latitude !== undefined
                        ? String(storeState.profile.coordinates.latitude)
                        : '12.5218'
                    }
                    onChange={(e) => setLat(e.target.value)}
                    className={`w-full px-4 py-3.5 rounded-2xl border text-sm font-bold ${
                      isEditing
                        ? 'bg-white border-[#1B5E20] text-[#1A2E1A]'
                        : 'bg-[#F4F8F4] border-[#D5E3D5] text-[#1A2E1A]'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#526652] uppercase tracking-wider mb-1.5">
                    Longitude
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    disabled={!isEditing}
                    value={
                      isEditing
                        ? lng
                        : storeState.profile.coordinates?.longitude !== undefined
                        ? String(storeState.profile.coordinates.longitude)
                        : '76.8951'
                    }
                    onChange={(e) => setLng(e.target.value)}
                    className={`w-full px-4 py-3.5 rounded-2xl border text-sm font-bold ${
                      isEditing
                        ? 'bg-white border-[#1B5E20] text-[#1A2E1A]'
                        : 'bg-[#F4F8F4] border-[#D5E3D5] text-[#1A2E1A]'
                    }`}
                  />
                </div>
              </div>

              {isEditing && (
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="px-5 py-3 rounded-2xl bg-[#F4F8F4] text-[#1A2E1A] text-xs font-extrabold border border-[#D5E3D5]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-3 rounded-2xl bg-[#1B5E20] hover:bg-[#144718] text-white text-xs font-extrabold shadow-sm"
                  >
                    Save Location Preferences
                  </button>
                </div>
              )}
            </form>
          )}

          {/* TAB 5: LANGUAGE PREFERENCES */}
          {activeTab === 'language' && (
            <div className="space-y-6">
              <div className="border-b border-[#E2ECE2] pb-4">
                <h2 className="text-lg font-black text-[#1A2E1A]">Language Preferences</h2>
                <p className="text-xs text-[#526652]">
                  Choose your preferred language for crop guides, dashboard labels, and plant scan results.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-[#F9FBF9] border border-[#D5E3D5] flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-extrabold text-[#1A2E1A]">
                    Active Display Language
                  </p>
                  <p className="text-xs text-[#526652] mt-0.5">
                    Switch instantaneously across English, ಕನ್ನಡ, हिन्दी, తెలుగు, and தமிழ்.
                  </p>
                </div>
                <LanguageSelector />
              </div>
            </div>
          )}

          {/* TAB 6: SECURITY SETTINGS */}
          {activeTab === 'security' && (
            <div className="space-y-8">
              {/* Change Password Section */}
              <div>
                <div className="border-b border-[#E2ECE2] pb-4 mb-5">
                  <h2 className="text-lg font-black text-[#1A2E1A]">Change Account Password</h2>
                  <p className="text-xs text-[#526652]">
                    Update your password using scrypt cryptographic hashing and refresh your active session.
                  </p>
                </div>

                {passwordStatus && (
                  <div
                    role="status"
                    className={`mb-5 p-4 rounded-2xl border text-xs font-bold ${
                      passwordStatus.type === 'success'
                        ? 'bg-[#E8F5E9] border-[#81C784] text-[#1B5E20]'
                        : 'bg-[#FFEBEE] border-[#EF9A9A] text-[#C62828]'
                    }`}
                  >
                    {passwordStatus.message}
                  </div>
                )}

                <form onSubmit={handleChangePassword} className="space-y-4 max-w-xl">
                  <div>
                    <label
                      htmlFor="sec-current-password"
                      className="block text-xs font-extrabold text-[#1A2E1A] uppercase tracking-wider mb-1.5"
                    >
                      Current Password
                    </label>
                    <div className="relative">
                      <input
                        id="sec-current-password"
                        type={showCurrentPw ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Enter your current password"
                        className="w-full pl-4 pr-16 py-3.5 rounded-2xl border border-[#D5E3D5] text-sm font-semibold text-[#1A2E1A] bg-[#F9FBF9] focus:bg-white focus:outline-none focus:border-[#1B5E20]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPw((prev) => !prev)}
                        className="absolute inset-y-1.5 right-2 px-3 rounded-xl text-xs font-extrabold text-[#1B5E20] hover:bg-[#E8F5E9]"
                      >
                        {showCurrentPw ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="sec-new-password"
                        className="block text-xs font-extrabold text-[#1A2E1A] uppercase tracking-wider mb-1.5"
                      >
                        New Password
                      </label>
                      <div className="relative">
                        <input
                          id="sec-new-password"
                          type={showNewPw ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="8+ chars, letters & numbers"
                          className="w-full pl-4 pr-16 py-3.5 rounded-2xl border border-[#D5E3D5] text-sm font-semibold text-[#1A2E1A] bg-[#F9FBF9] focus:bg-white focus:outline-none focus:border-[#1B5E20]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPw((prev) => !prev)}
                          className="absolute inset-y-1.5 right-2 px-3 rounded-xl text-xs font-extrabold text-[#1B5E20] hover:bg-[#E8F5E9]"
                        >
                          {showNewPw ? 'Hide' : 'Show'}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="sec-confirm-password"
                        className="block text-xs font-extrabold text-[#1A2E1A] uppercase tracking-wider mb-1.5"
                      >
                        Confirm New Password
                      </label>
                      <input
                        id="sec-confirm-password"
                        type={showNewPw ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        className="w-full px-4 py-3.5 rounded-2xl border border-[#D5E3D5] text-sm font-semibold text-[#1A2E1A] bg-[#F9FBF9] focus:bg-white focus:outline-none focus:border-[#1B5E20]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <Link
                      href="/forgot-password"
                      className="text-xs font-extrabold text-[#1B5E20] hover:underline"
                    >
                      Forgot your current password? Reset via token →
                    </Link>
                    <button
                      type="submit"
                      disabled={isChangingPassword}
                      className="px-6 py-3.5 rounded-2xl bg-[#1B5E20] hover:bg-[#144718] text-white text-xs font-extrabold shadow-sm disabled:opacity-60"
                    >
                      {isChangingPassword ? 'Updating Password...' : 'Update Password'}
                    </button>
                  </div>
                </form>
              </div>

              {/* Active Session & Sign Out */}
              <div className="pt-6 border-t border-[#E2ECE2] flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-black text-[#1A2E1A]">Active Session Control</h3>
                  <p className="text-xs text-[#526652]">
                    Sign out of your HTTP-only server session and Google cloud session on this device.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSignOutAll}
                  className="px-5 py-3 rounded-2xl bg-[#F4F8F4] hover:bg-[#FFEBEE] text-[#C62828] font-extrabold text-xs border border-[#EF9A9A] transition-colors"
                >
                  Sign Out of Account
                </button>
              </div>

              {/* Device Workspace Reset */}
              <div className="p-5 rounded-2xl bg-[#FFF8E1] border border-[#FFE082] flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-black text-[#E65100]">
                    Reset Local Device Workspace
                  </h3>
                  <p className="text-xs text-[#5D4037] mt-0.5">
                    Clears local browser cache on this device and restarts the 3-step farm setup wizard.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetWorkspace}
                  className="px-4 py-2.5 rounded-xl bg-white hover:bg-[#FFEBEE] text-[#C62828] font-extrabold text-xs border border-[#EF9A9A]"
                >
                  Reset Local Cache
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
