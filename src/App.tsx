import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from './lib/firebase';
import {
  normalizeToolkitForToday,
  subscribeApprovedVideos,
  subscribeContentAlerts,
  subscribeEngagementState,
  subscribeExamPlans,
  subscribeFamily,
  subscribeFamilyEvents,
  subscribeSafePlaces,
  subscribeSchedules,
  subscribeTeachBackNotes,
  subscribeToolkitState,
  subscribeTutorMessages,
  subscribeUserProfile,
  updateUserRoleMode,
} from './lib/familyService';
import type {
  ApprovedVideo,
  EngagementState,
  ExamPlan,
  FamilyDoc,
  FamilyEvent,
  ParentContentAlert,
  SafePlace,
  ScheduleItem,
  TeachBackNote,
  ToolkitState,
  TutorMessage,
  UserProfile,
  UserRole,
} from './lib/types';
import { AuthOnboarding } from './components/AuthOnboarding';
import { BazaarTrustView } from './components/BazaarTrustView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ParentDashboard } from './components/ParentDashboard';
import { StudentDashboard } from './components/StudentDashboard';
import { OfflineIndicator } from './components/PWAInstallControls';
import { TutorialVideoProvider } from './components/TutorialVideoModal';
import { PrayerPauseOverlay } from './components/PrayerPauseOverlay';
import { CompanionChatDrawer } from './components/CompanionChatDrawer';
import {
  HubSelector,
  SwitchHubBar,
  readLastHub,
  saveLastHub,
  type ActiveHub,
  type HubKey,
} from './components/HubSelector';
import { CompanionProvider, useCompanion } from './lib/companionContext';
import { ThemeProvider } from './lib/theme';

function EmbeddedDirectoryHub() {
  const { language, setLanguage } = useCompanion();
  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-24">
      <BazaarTrustView
        embedded
        initialLanguage={language}
        onLanguageChange={setLanguage}
      />
    </main>
  );
}

type AppScreen = 'hub' | 'auth' | 'student' | 'parent' | 'bazaar';

function isBazaarUrlRequested(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('view')?.toLowerCase() === 'bazaartrust') return true;
    return window.location.hash.toLowerCase() === '#bazaartrust';
  } catch {
    return false;
  }
}

function HikmoraApp() {
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [family, setFamily] = useState<FamilyDoc | null>(null);
  const [events, setEvents] = useState<FamilyEvent[]>([]);
  const [tutorMessages, setTutorMessages] = useState<TutorMessage[]>([]);
  const [teachBackNotes, setTeachBackNotes] = useState<TeachBackNote[]>([]);
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [safePlaces, setSafePlaces] = useState<SafePlace[]>([]);
  const [engagement, setEngagement] = useState<EngagementState | null>(null);
  const [rawToolkit, setRawToolkit] = useState<ToolkitState | null>(null);
  const [approvedVideos, setApprovedVideos] = useState<ApprovedVideo[]>([]);
  const [examPlans, setExamPlans] = useState<ExamPlan[]>([]);
  const [contentAlerts, setContentAlerts] = useState<ParentContentAlert[]>([]);

  const [screen, setScreen] = useState<AppScreen>(() =>
    isBazaarUrlRequested() ? 'bazaar' : 'hub'
  );
  const [activeHub, setActiveHub] = useState<ActiveHub>(() =>
    isBazaarUrlRequested() ? 'directory' : 'hub'
  );
  const [pendingHub, setPendingHub] = useState<HubKey | null>(null);
  const [lastHub, setLastHub] = useState<HubKey | null>(() => readLastHub());
  const [selectedRole, setSelectedRole] = useState<UserRole>('student');
  const [mapsApiKey, setMapsApiKey] = useState<string>(
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
  );
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  // Listen for Google Maps Platform Demo Key quota errors (persisted at app root)
  useEffect(() => {
    const onQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Load Maps JS browser key fallback from server config if not in Vite env
  useEffect(() => {
    if (mapsApiKey) return;
    fetch('/api/config')
      .then((r) => r.json())
      .then((d: { mapsApiKey?: string }) => {
        if (d.mapsApiKey) setMapsApiKey(d.mapsApiKey);
      })
      .catch(() => {
        // Handled cleanly in map view
      });
  }, [mapsApiKey]);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setProfile(null);
        setFamily(null);
        setEvents([]);
        setTutorMessages([]);
        setTeachBackNotes([]);
        setSchedules([]);
        setSafePlaces([]);
        setEngagement(null);
        setRawToolkit(null);
        setApprovedVideos([]);
        setExamPlans([]);
        setContentAlerts([]);
      }
    });
    return () => unsub();
  }, []);

  // Real-time UserProfile listener (only when authenticated)
  useEffect(() => {
    if (!authReady || !authUser) return;
    return subscribeUserProfile(authUser.uid, (prof) => {
      setProfile(prof);
    });
  }, [authReady, authUser]);

  // Real-time Family listener
  useEffect(() => {
    if (!authReady || !authUser || !profile?.familyCode) {
      setFamily(null);
      return;
    }
    return subscribeFamily(profile.familyCode, (fam) => {
      setFamily(fam);
    });
  }, [authReady, authUser, profile?.familyCode]);

  // Real-time Events, Tutor Messages, Teach-Me-Back Notes, Schedules, Safe Places & Engagement listeners
  useEffect(() => {
    if (!authReady || !authUser || !family) {
      setEvents([]);
      setTutorMessages([]);
      setTeachBackNotes([]);
      setSchedules([]);
      setSafePlaces([]);
      setEngagement(null);
      setRawToolkit(null);
      setApprovedVideos([]);
      setExamPlans([]);
      setContentAlerts([]);
      return;
    }
    const isParentMember = family.parentUid === authUser.uid;
    const unsubEvents = subscribeFamilyEvents(
      family.familyCode,
      authUser.uid,
      isParentMember,
      setEvents
    );
    const unsubMessages = subscribeTutorMessages(
      family.familyCode,
      authUser.uid,
      isParentMember,
      setTutorMessages
    );
    const unsubNotes = subscribeTeachBackNotes(
      family.familyCode,
      authUser.uid,
      isParentMember,
      setTeachBackNotes
    );
    const unsubSchedules = subscribeSchedules(
      family.familyCode,
      authUser.uid,
      isParentMember,
      setSchedules
    );
    const unsubPlaces = subscribeSafePlaces(
      family.familyCode,
      authUser.uid,
      isParentMember,
      setSafePlaces
    );
    const unsubEngagement = subscribeEngagementState(
      family.familyCode,
      setEngagement
    );
    const unsubToolkit = subscribeToolkitState(
      family.familyCode,
      setRawToolkit
    );
    const unsubVideos = subscribeApprovedVideos(
      family.familyCode,
      authUser.uid,
      isParentMember,
      setApprovedVideos
    );
    const unsubExamPlans = subscribeExamPlans(
      family.familyCode,
      authUser.uid,
      isParentMember,
      setExamPlans
    );
    const unsubContentAlerts = subscribeContentAlerts(
      family.familyCode,
      authUser.uid,
      isParentMember,
      setContentAlerts
    );

    return () => {
      unsubEvents();
      unsubMessages();
      unsubNotes();
      unsubSchedules();
      unsubPlaces();
      unsubEngagement();
      unsubToolkit();
      unsubVideos();
      unsubExamPlans();
      unsubContentAlerts();
    };
  }, [authReady, authUser, family?.familyCode, family?.parentUid]);

  const getSignedInRole = (): UserRole => {
    if (profile?.role === 'parent') return 'parent';
    if (profile?.role === 'student') return 'student';
    if (authUser && family && family.parentUid === authUser.uid) return 'parent';
    return 'student';
  };

  const clearBazaarUrlParam = () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('view');
      if (url.hash.toLowerCase() === '#bazaartrust') url.hash = '';
      window.history.replaceState(null, '', url.toString());
    } catch {
      // Ignore history failure
    }
  };

  const setBazaarUrlParam = () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('view', 'bazaartrust');
      window.history.replaceState(null, '', url.toString());
    } catch {
      // Ignore history failure in restricted iframes
    }
  };

  const handleSelectHub = (hub: HubKey) => {
    saveLastHub(hub);
    setLastHub(hub);

    if (hub === 'directory') {
      setPendingHub(null);
      setActiveHub('directory');
      if (authUser && family) {
        clearBazaarUrlParam();
        setScreen(getSignedInRole());
      } else {
        setBazaarUrlParam();
        setScreen('bazaar');
      }
      return;
    }

    clearBazaarUrlParam();

    if (authUser && family) {
      const targetRole = getSignedInRole();
      setPendingHub(null);
      setSelectedRole(targetRole);
      setActiveHub(hub);
      setScreen(targetRole);
      return;
    }

    setPendingHub(hub);
    setActiveHub('hub');
    setScreen('auth');
  };

  const handleReturnToHub = () => {
    clearBazaarUrlParam();
    setPendingHub(null);
    setActiveHub('hub');
    setScreen('hub');
  };

  const handleOnboardingComplete = (role: UserRole) => {
    clearBazaarUrlParam();
    setSelectedRole(role);
    if (pendingHub) {
      setActiveHub(pendingHub);
      setPendingHub(null);
      setScreen(role === 'parent' ? 'parent' : 'student');
    } else {
      setActiveHub('hub');
      setScreen('hub');
    }
  };

  const handleVerifiedStudentExit = async () => {
    clearBazaarUrlParam();
    if (authUser && family && family.parentUid === authUser.uid) {
      await updateUserRoleMode(authUser.uid, 'parent').catch(() => {});
      setActiveHub('hub');
      setScreen('hub');
    } else {
      await auth.signOut();
      setActiveHub('hub');
      setScreen('hub');
    }
  };

  const handleSwitchToStudentFromParent = async () => {
    if (authUser) {
      await updateUserRoleMode(authUser.uid, 'student').catch(() => {});
    }
    setActiveHub('safety');
    setScreen('student');
  };

  const handleSignOut = async () => {
    clearBazaarUrlParam();
    await auth.signOut();
    setPendingHub(null);
    setActiveHub('hub');
    setScreen('hub');
  };

  const normalizedToolkit = family ? normalizeToolkitForToday(rawToolkit, family) : null;

  return (
    <CompanionProvider
      family={family}
      toolkit={normalizedToolkit}
      actorUid={authUser?.uid ?? null}
    >
    <div className="min-h-screen hikmora-global-bg text-[#1C1917] dark:text-[#F8FAFC] transition-colors duration-200">
      {/* Required Google Maps Platform Demo Quota Banner (Case A) */}
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 dark:bg-amber-950/80 border-b border-amber-200 dark:border-amber-500/40 text-amber-900 dark:text-amber-100 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 dark:text-amber-200 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {screen === 'bazaar' ? (
        <>
          <SwitchHubBar
            activeHub="directory"
            role={authUser && family ? getSignedInRole() : null}
            onSwitchHub={handleReturnToHub}
            onSelectHub={handleSelectHub}
          />
          <EmbeddedDirectoryHub />
        </>
      ) : screen === 'hub' ? (
        <HubSelector
          role={authUser && family ? getSignedInRole() : null}
          userName={
            authUser && family
              ? getSignedInRole() === 'parent'
                ? family.parentName
                : family.studentName
              : undefined
          }
          isSignedIn={Boolean(authUser && family)}
          lastHub={lastHub}
          onSelectHub={handleSelectHub}
          onSignIn={() => {
            setPendingHub(null);
            setScreen('auth');
          }}
          onSignOut={() => void handleSignOut()}
        />
      ) : !authReady ? (
        <div className="min-h-screen flex items-center justify-center p-6">
          <div className="text-center space-y-2">
            <p className="font-display text-3xl font-semibold text-[#065F46] dark:text-[#F59E0B]">
              Qalbi OS
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-300">
              Connecting securely to your family hub...
            </p>
          </div>
        </div>
      ) : screen === 'auth' || !authUser || !family ? (
        <AuthOnboarding
          selectedRole={selectedRole}
          onChangeRole={setSelectedRole}
          targetSpaceLabel={
            pendingHub === 'safety'
              ? 'Safety'
              : pendingHub === 'library'
                ? 'Maktabat al-Hikmah'
                : undefined
          }
          authUser={authUser}
          profile={profile}
          family={family}
          onBack={handleReturnToHub}
          onComplete={handleOnboardingComplete}
        />
      ) : activeHub === 'hub' ? (
        <HubSelector
          role={getSignedInRole()}
          userName={
            getSignedInRole() === 'parent'
              ? family.parentName
              : family.studentName
          }
          isSignedIn
          lastHub={lastHub}
          onSelectHub={handleSelectHub}
          onSignOut={() => void handleSignOut()}
        />
      ) : (
        <>
          <SwitchHubBar
            activeHub={activeHub}
            role={screen === 'parent' ? 'parent' : 'student'}
            onSwitchHub={handleReturnToHub}
            onSelectHub={handleSelectHub}
          />
          {activeHub === 'directory' ? (
            <EmbeddedDirectoryHub />
          ) : screen === 'student' ? (
            <StudentDashboard
              family={family}
              actorUid={authUser.uid}
              tutorMessages={tutorMessages}
              teachBackNotes={teachBackNotes}
              schedules={schedules}
              safePlaces={safePlaces}
              engagement={engagement}
              toolkit={normalizeToolkitForToday(rawToolkit, family)}
              approvedVideos={approvedVideos}
              examPlans={examPlans}
              initialView={activeHub === 'library' ? 'library' : 'hub'}
              embeddedInHub
              onVerifiedExit={() => void handleVerifiedStudentExit()}
            />
          ) : (
            <ParentDashboard
              family={family}
              actorUid={authUser.uid}
              events={events}
              teachBackNotes={teachBackNotes}
              schedules={schedules}
              safePlaces={safePlaces}
              engagement={engagement}
              toolkit={normalizeToolkitForToday(rawToolkit, family)}
              approvedVideos={approvedVideos}
              examPlans={examPlans}
              contentAlerts={contentAlerts}
              mapsApiKey={mapsApiKey}
              initialTab={activeHub === 'library' ? 'library' : 'hub'}
              embeddedInHub
              onSwitchToStudentMode={() => void handleSwitchToStudentFromParent()}
              onSignOut={() => void handleSignOut()}
            />
          )}
        </>
      )}
      <PrayerPauseOverlay />
      <CompanionChatDrawer
        hidden={
          screen === 'hub' ||
          family?.safetyStatus === 'RED_ALERT' ||
          activeHub === 'hub'
        }
      />
      <OfflineIndicator />
    </div>
    </CompanionProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <TutorialVideoProvider>
          <HikmoraApp />
        </TutorialVideoProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
