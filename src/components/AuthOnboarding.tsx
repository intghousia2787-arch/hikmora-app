import React, { useEffect, useState } from 'react';
import { signInWithPopup, type User } from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  Copy,
  KeyRound,
  Link2,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import {
  createParentFamily,
  linkStudentToFamily,
  updateUserRoleMode,
} from '../lib/familyService';
import { LANGUAGE_OPTIONS } from '../lib/i18n';
import { formatReadableError } from '../lib/imageUtils';
import {
  STUDENT_CLASSES,
  type FamilyDoc,
  type StudentClassOption,
  type SupportedLanguage,
  type UserProfile,
  type UserRole,
} from '../lib/types';
import { ThemeToggleButton } from '../lib/theme';
import { QalamStarWatermark } from './HikmoraBrandMarks';
import { TutorialVideoHeaderLink } from './TutorialVideoModal';

interface AuthOnboardingProps {
  selectedRole: UserRole;
  onChangeRole?: (role: UserRole) => void;
  targetSpaceLabel?: string;
  authUser: User | null;
  profile: UserProfile | null;
  family: FamilyDoc | null;
  onBack: () => void;
  onComplete: (role: UserRole, familyCode: string) => void;
}

export const AuthOnboarding: React.FC<AuthOnboardingProps> = ({
  selectedRole,
  onChangeRole,
  targetSpaceLabel,
  authUser,
  profile,
  family,
  onBack,
  onComplete,
}) => {
  const [signingIn, setSigningIn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Parent setup state
  const [parentName, setParentName] = useState(
    authUser?.displayName || profile?.displayName || ''
  );
  const [contactEmail, setContactEmail] = useState(
    authUser?.email || profile?.contactEmail || ''
  );
  const [contactPhone, setContactPhone] = useState(profile?.contactPhone || '');
  const [preferredLanguage, setPreferredLanguage] = useState<SupportedLanguage>(
    profile?.preferredLanguage || 'en'
  );
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Student setup state
  const [studentName, setStudentName] = useState(
    family?.studentName || authUser?.displayName || ''
  );
  const [studentClass, setStudentClass] = useState<Exclude<StudentClassOption, ''>>(
    (family?.studentClass as Exclude<StudentClassOption, ''>) || 'Class 8'
  );
  const [studentCity, setStudentCity] = useState(
    family?.studentCity || 'Hyderabad'
  );
  const [studentPhone, setStudentPhone] = useState(family?.studentPhone || '');
  const [pairingCodeInput, setPairingCodeInput] = useState(
    profile?.familyCode || ''
  );

  useEffect(() => {
    const nextName = authUser?.displayName || profile?.displayName || '';
    if (nextName) {
      setParentName((prev) => prev || nextName);
    }
    const nextEmail = authUser?.email || profile?.contactEmail || '';
    if (nextEmail) {
      setContactEmail((prev) => prev || nextEmail);
    }
    if (profile?.contactPhone) {
      setContactPhone((prev) => prev || profile.contactPhone);
    }
    if (profile?.preferredLanguage) {
      setPreferredLanguage(profile.preferredLanguage);
    }
    if (profile?.familyCode) {
      setPairingCodeInput((prev) => prev || profile.familyCode);
    }
  }, [authUser, profile]);

  useEffect(() => {
    const nextStudentName = family?.studentName || authUser?.displayName || '';
    if (nextStudentName) {
      setStudentName((prev) => prev || nextStudentName);
    }
    if (family?.studentClass) {
      setStudentClass(family.studentClass as Exclude<StudentClassOption, ''>);
    }
    if (family?.studentCity) {
      setStudentCity(family.studentCity);
    }
    if (family?.studentPhone) {
      setStudentPhone((prev) => prev || family.studentPhone || '');
    }
  }, [authUser, family]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setError('');
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user.displayName && !parentName) {
        setParentName(result.user.displayName);
      }
      if (result.user.displayName && !studentName) {
        setStudentName(result.user.displayName);
      }
      if (result.user.email) {
        setContactEmail(result.user.email);
      }
    } catch (err) {
      setError(
        formatReadableError(err, 'Sign-in was cancelled. Please try again.')
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleParentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser) return;
    setError('');

    if (!parentName.trim()) {
      setError('Please enter your name.');
      return;
    }
    if (!/^\d{4}$/.test(pin)) {
      setError('Security PIN must be exactly 4 digits.');
      return;
    }
    if (pin !== confirmPin) {
      setError('PIN confirmation does not match.');
      return;
    }

    setSubmitting(true);
    try {
      const code = await createParentFamily({
        uid: authUser.uid,
        parentName: parentName.trim(),
        contactEmail: (contactEmail || authUser.email || '').trim(),
        contactPhone: contactPhone.trim(),
        preferredLanguage,
        pin,
      });
      setCreatedCode(code);
    } catch (err) {
      setError(
        formatReadableError(err, 'Unable to create family account.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser) return;
    setError('');

    if (!studentName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!studentCity.trim()) {
      setError('Please enter your city for live prayer times.');
      return;
    }

    const formatted = pairingCodeInput.trim().toUpperCase();
    if (!/^(HIK|ILM)-[A-Z0-9]{3}$/.test(formatted)) {
      setError('Enter the 6-character Pairing Code in format HIK-492.');
      return;
    }

    setSubmitting(true);
    try {
      const code = await linkStudentToFamily({
        uid: authUser.uid,
        studentName: studentName.trim(),
        studentClass,
        studentCity: studentCity.trim(),
        studentPhone: studentPhone.trim(),
        contactEmail: (contactEmail || authUser.email || '').trim(),
        pairingCode: formatted,
      });
      onComplete('student', code);
    } catch (err) {
      setError(
        formatReadableError(err, 'Could not link with that Pairing Code.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleContinueExisting = async () => {
    if (!authUser || !profile?.familyCode) return;
    setSubmitting(true);
    try {
      await updateUserRoleMode(authUser.uid, selectedRole);
      onComplete(selectedRole, profile.familyCode);
    } catch (err) {
      setError(formatReadableError(err, 'Unable to open dashboard.'));
    } finally {
      setSubmitting(false);
    }
  };

  // Pairing Code Success Screen for New Parent
  if (createdCode) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/30 p-8 shadow-sm text-center">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-[#042F2E] text-[#065F46] dark:text-[#F59E0B] flex items-center justify-center mx-auto mb-5">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <p className="text-sm font-medium text-[#D97706] dark:text-[#F59E0B]">
            Assalamu Alaikum, {parentName}
          </p>
          <h1 className="text-3xl font-semibold text-slate-900 dark:text-[#F8FAFC] mt-1">
            Your Family Hub is Ready
          </h1>
          <p className="text-sm text-slate-600 dark:text-emerald-100/85 mt-2.5 leading-relaxed">
            Share this unique Pairing Code with your child when they sign in to
            Student Mode so their prayers, study time, and safety alerts sync to
            your hub in real time.
          </p>

          <div className="my-7 p-6 rounded-2xl bg-emerald-950 dark:bg-[#042F2E] border border-amber-500/30 text-white">
            <p className="text-xs text-emerald-200 mb-2">
              6-Character Parent Pairing Code
            </p>
            <div className="flex items-center justify-center gap-3">
              <span className="font-mono text-4xl font-semibold tracking-widest text-amber-300 tabular-nums">
                {createdCode}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyCode(createdCode)}
                aria-label="Copy pairing code"
                className="w-11 h-11 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
              >
                {copied ? (
                  <Check className="w-5 h-5 text-amber-300" />
                ) : (
                  <Copy className="w-5 h-5" />
                )}
              </button>
            </div>
            {copied && (
              <p className="text-xs text-amber-200 mt-2">Copied to clipboard</p>
            )}
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={() => onComplete('parent', createdCode)}
              className="w-full py-3.5 px-6 rounded-2xl bg-[#065F46] dark:bg-[#F59E0B] dark:text-slate-950 text-white font-semibold text-base hover:bg-emerald-900 transition-colors min-h-[50px]"
            >
              Open Parent Voice Hub
            </button>
            <p className="text-xs text-slate-500 dark:text-emerald-200/80">
              You can also enroll a student profile from Parent Hub to test both
              modes on this device.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="relative overflow-hidden bg-[#065F46] dark:bg-[#042F2E] islamic-lattice-header text-white border-b-2 border-[#D97706] dark:border-[#F59E0B] shadow-sm">
        <QalamStarWatermark className="hidden sm:block absolute right-6 top-1/2 -translate-y-1/2 w-40 h-24" />
        <div className="relative z-10 w-full max-w-4xl mx-auto px-6 py-4 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-medium text-emerald-100 hover:text-white min-h-[40px] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Spaces
          </button>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className="font-display text-xl font-semibold text-white block leading-none">
                Qalbi OS
              </span>
              <span className="text-[10px] font-medium text-amber-300 tracking-wide block mt-0.5">
                Wisdom for Excellence
              </span>
            </div>
            <TutorialVideoHeaderLink />
            <ThemeToggleButton />
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-xl mx-auto px-6 py-6 flex flex-col justify-center">
        <div className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/30 p-7 sm:p-9 shadow-sm">
          {onChangeRole && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-stone-100 dark:border-emerald-800/70">
              <span className="text-xs font-medium text-stone-600 dark:text-emerald-100/80">
                {targetSpaceLabel ? `Opening ${targetSpaceLabel} as` : 'Continue as'}
              </span>
              <div
                role="group"
                aria-label="Account mode"
                className="inline-flex items-center gap-1 p-1 rounded-xl bg-stone-100 dark:bg-[#042F2E] border border-stone-200/80 dark:border-emerald-700/60"
              >
                <button
                  type="button"
                  onClick={() => onChangeRole('student')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    selectedRole === 'student'
                      ? 'bg-[#065F46] text-white shadow-2xs dark:bg-[#F59E0B] dark:text-slate-950'
                      : 'text-stone-600 dark:text-emerald-100 hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  Student
                </button>
                <button
                  type="button"
                  onClick={() => onChangeRole('parent')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    selectedRole === 'parent'
                      ? 'bg-[#065F46] text-white shadow-2xs dark:bg-[#F59E0B] dark:text-slate-950'
                      : 'text-stone-600 dark:text-emerald-100 hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  Parent
                </button>
              </div>
            </div>
          )}

          <p className="text-xs font-medium text-[#D97706] dark:text-[#F59E0B] mb-1">
            {selectedRole === 'parent'
              ? 'Parent Account & Security PIN'
              : 'Student Enrollment & Pairing'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-[#F8FAFC] tracking-tight">
            {selectedRole === 'parent'
              ? 'Set up your Parent Hub'
              : 'Link to your Parent Hub'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-emerald-100/85 mt-1.5 mb-6">
            {selectedRole === 'parent'
              ? 'Sign in, choose your spoken summary language, and set a 4-digit security PIN.'
              : 'Sign in and enter your Parent’s 6-character Pairing Code (e.g., HIK-492).'}
          </p>

          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-500/40 text-sm text-red-800 dark:text-red-200"
            >
              {error}
            </div>
          )}

          {/* Step 1: Verified Sign-In */}
          {!authUser ? (
            <div className="space-y-5">
              <div className="p-5 rounded-2xl bg-stone-50 dark:bg-[#042F2E]/80 border border-stone-200/80 dark:border-[#F59E0B]/25 space-y-3">
                <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  Step 1 · Verify your Email Account
                </p>
                <p className="text-xs text-slate-600 dark:text-emerald-100/80 leading-relaxed">
                  Qalbi OS uses verified Google Sign-In to protect family data,
                  real-time sync, and Parent PIN security. You can also add your
                  phone number in the next step.
                </p>
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void handleGoogleSignIn()}
                  className="w-full py-3.5 px-5 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:hover:bg-amber-400 text-white dark:text-slate-950 font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors min-h-[48px] disabled:opacity-60"
                >
                  <Mail className="w-4 h-4" />
                  {signingIn
                    ? 'Signing in...'
                    : 'Continue with Verified Email (Google)'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Already linked quick resume banner */}
              {profile?.familyCode && family && (
                <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-[#042F2E] border border-emerald-200 dark:border-[#F59E0B]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#065F46] dark:text-[#F59E0B]">
                      Linked Family Found · {profile.familyCode}
                    </p>
                    <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                      {family.parentName}
                      {family.studentName ? ` & ${family.studentName}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleContinueExisting()}
                    className="px-4 py-2.5 rounded-xl bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950 text-xs font-semibold hover:bg-emerald-900 dark:hover:bg-amber-400 transition-colors whitespace-nowrap min-h-[44px]"
                  >
                    Open {selectedRole === 'parent' ? 'Parent' : 'Student'} Mode
                  </button>
                </div>
              )}

              {/* Signed-in account summary */}
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-emerald-200/80 pb-3 border-b border-stone-100 dark:border-emerald-800">
                <span>Signed in as {authUser.email}</span>
                <button
                  type="button"
                  onClick={() => void auth.signOut()}
                  className="text-slate-600 dark:text-[#F59E0B] hover:text-slate-900 dark:hover:text-amber-300 underline"
                >
                  Switch account
                </button>
              </div>

              {selectedRole === 'parent' ? (
                <form onSubmit={handleParentSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1.5">
                      Parent Full Name
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-slate-400 dark:text-emerald-300/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={parentName}
                        onChange={(e) => setParentName(e.target.value)}
                        placeholder="e.g., Amina Begum"
                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-sm text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1.5">
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 dark:text-emerald-300/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          maxLength={120}
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          placeholder="parent@email.com"
                          className="w-full pl-10 pr-3 py-3 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-sm text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1.5">
                        Phone Number
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-slate-400 dark:text-emerald-300/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          maxLength={24}
                          value={contactPhone}
                          onChange={(e) => setContactPhone(e.target.value)}
                          placeholder="+91 98765 43210"
                          className="w-full pl-10 pr-3 py-3 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-sm text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1.5">
                      Preferred Voice Summary Language
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {LANGUAGE_OPTIONS.map((lang) => {
                        const active = preferredLanguage === lang.code;
                        return (
                          <button
                            key={lang.code}
                            type="button"
                            onClick={() => setPreferredLanguage(lang.code)}
                            className={`py-2.5 px-3 rounded-xl text-sm font-medium border transition-colors min-h-[44px] ${
                              active
                                ? 'bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950 border-[#065F46] dark:border-[#F59E0B]'
                                : 'bg-stone-50 dark:bg-[#042F2E] text-slate-700 dark:text-emerald-100 border-stone-200 dark:border-[#F59E0B]/25 hover:bg-stone-100 dark:hover:bg-[#042F2E]/80'
                            }`}
                          >
                            {lang.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1.5">
                        Set 4-Digit Security PIN
                      </label>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-slate-400 dark:text-emerald-300/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="password"
                          inputMode="numeric"
                          pattern="\d{4}"
                          maxLength={4}
                          required
                          value={pin}
                          onChange={(e) =>
                            setPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                          }
                          placeholder="••••"
                          className="w-full pl-10 pr-4 py-3 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-sm font-mono tracking-[0.3em] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1.5">
                        Confirm 4-Digit PIN
                      </label>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-slate-400 dark:text-emerald-300/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="password"
                          inputMode="numeric"
                          pattern="\d{4}"
                          maxLength={4}
                          required
                          value={confirmPin}
                          onChange={(e) =>
                            setConfirmPin(
                              e.target.value.replace(/\D/g, '').slice(0, 4)
                            )
                          }
                          placeholder="••••"
                          className="w-full pl-10 pr-4 py-3 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-sm font-mono tracking-[0.3em] text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full mt-2 py-3.5 px-6 rounded-2xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:hover:bg-amber-400 text-white dark:text-slate-950 font-semibold text-sm transition-colors min-h-[48px] disabled:opacity-60"
                  >
                    {submitting
                      ? 'Creating Family & Generating Code...'
                      : 'Create Parent Hub & Get Pairing Code'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleStudentSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1.5">
                      Parent’s 6-Character Pairing Code
                    </label>
                    <div className="relative">
                      <Link2 className="w-4 h-4 text-[#D97706] dark:text-[#F59E0B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        maxLength={7}
                        value={pairingCodeInput}
                        onChange={(e) =>
                          setPairingCodeInput(e.target.value.toUpperCase())
                        }
                        placeholder="HIK-492"
                        className="w-full pl-10 pr-4 py-3 rounded-xl border-2 border-amber-200 dark:border-[#F59E0B]/40 bg-amber-50/40 dark:bg-[#042F2E] text-base font-mono font-semibold tracking-widest text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#D97706] dark:focus:border-[#F59E0B]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1.5">
                      Student Name
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-slate-400 dark:text-emerald-300/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={studentName}
                        onChange={(e) => setStudentName(e.target.value)}
                        placeholder="e.g., Yusuf Ahmed"
                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-sm text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1.5">
                        Class (6–12)
                      </label>
                      <select
                        value={studentClass}
                        onChange={(e) =>
                          setStudentClass(
                            e.target.value as Exclude<StudentClassOption, ''>
                          )
                        }
                        className="w-full px-3.5 py-3 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-sm text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
                      >
                        {STUDENT_CLASSES.map((cls) => (
                          <option key={cls} value={cls}>
                            {cls}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1.5">
                        City (for live Prayer Times)
                      </label>
                      <div className="relative">
                        <MapPin className="w-4 h-4 text-slate-400 dark:text-emerald-300/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          maxLength={80}
                          value={studentCity}
                          onChange={(e) => setStudentCity(e.target.value)}
                          placeholder="e.g., Hyderabad"
                          className="w-full pl-10 pr-3 py-3 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-sm text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1.5">
                      Student Phone Number (Optional — for Parent quick-call)
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 dark:text-emerald-300/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        maxLength={24}
                        value={studentPhone}
                        onChange={(e) => setStudentPhone(e.target.value)}
                        placeholder="+91 98765 00000"
                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-sm text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full mt-2 py-3.5 px-6 rounded-2xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:hover:bg-amber-400 text-white dark:text-slate-950 font-semibold text-sm transition-colors min-h-[48px] disabled:opacity-60"
                  >
                    {submitting
                      ? 'Linking to Parent Hub...'
                      : 'Link Account & Open Student Mode'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
