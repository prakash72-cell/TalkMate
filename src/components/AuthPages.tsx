import { useState, type FormEvent } from 'react';
import { ArrowLeft, Mail, Lock, ShieldCheck, AlertCircle } from 'lucide-react';
import {
  auth,
  googleProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
} from '../firebase';
import type { AppRoute } from '../types';

interface AuthPagesProps {
  mode: 'welcome' | 'login' | 'register' | 'admin-login';
  onNavigate: (route: AppRoute) => void;
  onSuccess: (isAdminLogin: boolean) => void;
}

export function AuthPages({ mode, onNavigate, onSuccess }: AuthPagesProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const isAdminMode = mode === 'admin-login';
  const isRegister = mode === 'register';

  function mapAuthError(err: unknown): string {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('operation-not-allowed')) {
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method). Use Google Sign-In now, or enable Email/Password in Firebase Console.';
    }
    if (msg.includes('popup-closed-by-user')) {
      return 'Sign-in window was closed before completing.';
    }
    if (msg.includes('invalid-credential') || msg.includes('wrong-password')) {
      return 'Incorrect email or password.';
    }
    if (msg.includes('email-already-in-use')) {
      return 'An account with this email already exists. Please sign in instead.';
    }
    if (msg.includes('weak-password')) {
      return 'Please choose a stronger password (at least 6 characters).';
    }
    return msg;
  }

  async function handleGoogleSignIn() {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onSuccess(isAdminMode);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (isRegister && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      if (isRegister) {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
      onSuccess(isAdminMode);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handlePasswordReset() {
    setError('');
    setNotice('');
    if (!email.trim()) {
      setError('Enter your email address above first, then click Forgot password.');
      return;
    }
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setNotice('Password recovery email sent if that account exists.');
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  if (mode === 'welcome') {
    return (
      <div className="min-h-screen bg-[#F8F7FC] flex flex-col items-center justify-center px-5 py-12">
        <div className="w-full max-w-md bg-white border border-[#19172B]/[0.08] rounded-3xl p-8 md:p-10 text-center shadow-sm">
          <div className="font-display text-2xl font-extrabold text-[#19172B] mb-2">
            Talk<span className="text-[#7257E8]">Mate</span>
          </div>
          <p className="text-sm text-[#7257E8] font-medium mb-6">Talk First. Connect Naturally.</p>
          <p className="text-sm text-[#848297] leading-relaxed mb-8">
            Private one-to-one conversations for adults 18+ in India. No public profiles, no photos, no exposed phone numbers.
          </p>
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="w-full py-3.5 rounded-2xl bg-[#7257E8] hover:bg-[#5E43D6] text-white text-sm font-semibold transition-colors"
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="w-full py-3.5 rounded-2xl bg-[#F8F7FC] hover:bg-[#EFECF9] text-[#19172B] text-sm font-semibold border border-[#19172B]/10 transition-colors"
            >
              Sign In
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F7FC] flex flex-col items-center justify-center px-5 py-12">
      <div className="w-full max-w-md">
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="inline-flex items-center gap-1.5 text-sm text-[#848297] hover:text-[#19172B] mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to TalkMate
        </button>

        <div className="bg-white border border-[#19172B]/[0.08] rounded-3xl p-7 md:p-9 shadow-sm">
          <div className="mb-7">
            <div className="flex items-center gap-2 mb-3">
              {isAdminMode && (
                <ShieldCheck className="w-5 h-5 text-[#7257E8]" />
              )}
              <span className="font-display text-lg font-extrabold text-[#19172B]">
                Talk<span className="text-[#7257E8]">Mate</span>
              </span>
            </div>
            <h1 className="font-display text-2xl font-bold text-[#19172B] tracking-tight">
              {isAdminMode
                ? 'Admin Console Sign In'
                : isRegister
                  ? 'Join TalkMate'
                  : 'Welcome Back'}
            </h1>
            <p className="mt-1.5 text-sm text-[#848297]">
              {isAdminMode
                ? 'Verified administrator identity required. Protected by Firestore security rules.'
                : isRegister
                  ? 'Your email stays completely private and is never shown in chats.'
                  : 'Sign in to continue to your private dashboard.'}
            </p>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleSignIn}
            className="w-full py-3 px-4 rounded-xl border border-[#19172B]/15 bg-white hover:bg-[#F8F7FC] text-[#19172B] text-sm font-semibold flex items-center justify-center gap-3 transition-colors disabled:opacity-60"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            Continue with Google
          </button>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-[#19172B]/10" />
            <span className="text-xs text-[#848297]">or with email</span>
            <div className="h-px flex-1 bg-[#19172B]/10" />
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-4">
            <div>
              <label htmlFor="auth-email" className="block text-sm font-medium text-[#19172B] mb-1.5">
                Email address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#848297] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[#19172B]/15 bg-[#F8F7FC] pl-10 pr-4 py-2.5 text-sm text-[#19172B] focus:outline-none focus:ring-2 focus:ring-[#7257E8]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-sm font-medium text-[#19172B] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#848297] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-xl border border-[#19172B]/15 bg-[#F8F7FC] pl-10 pr-4 py-2.5 text-sm text-[#19172B] focus:outline-none focus:ring-2 focus:ring-[#7257E8]"
                />
              </div>
            </div>

            {isRegister && (
              <div>
                <label htmlFor="auth-confirm" className="block text-sm font-medium text-[#19172B] mb-1.5">
                  Confirm password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#848297] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-confirm"
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    className="w-full rounded-xl border border-[#19172B]/15 bg-[#F8F7FC] pl-10 pr-4 py-2.5 text-sm text-[#19172B] focus:outline-none focus:ring-2 focus:ring-[#7257E8]"
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-xl bg-[#E45C65]/10 text-[#E45C65] p-3 text-xs leading-relaxed">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {notice && (
              <div className="rounded-xl bg-[#24A06B]/10 text-[#24A06B] p-3 text-xs leading-relaxed">
                {notice}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-xl bg-[#7257E8] hover:bg-[#5E43D6] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              {busy ? 'Please wait...' : isRegister ? 'Create Account' : 'Sign In'}
            </button>
          </form>

          {!isRegister && !isAdminMode && (
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={handlePasswordReset}
                className="text-xs text-[#848297] hover:text-[#7257E8] transition-colors"
              >
                Forgot password?
              </button>
            </div>
          )}

          {!isAdminMode && (
            <p className="mt-6 text-center text-xs text-[#848297]">
              {isRegister ? 'Already have an account?' : 'New to TalkMate?'}{' '}
              <button
                type="button"
                onClick={() => onNavigate(isRegister ? 'login' : 'register')}
                className="text-[#7257E8] font-semibold hover:underline"
              >
                {isRegister ? 'Sign in' : 'Create an account'}
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
