import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, ArrowRight, ShieldAlert, Check } from 'lucide-react';
import {
  CONVERSATION_INTENTIONS,
  SUPPORTED_LANGUAGES,
  type BackendCapabilities,
  type Gender,
} from '../types';
import { generateAnonymousAlias, isAdultDob } from '../utils/talkmateLogic';
import { completeOnboarding } from '../services/firestoreService';

interface OnboardingFlowProps {
  uid: string;
  email: string;
  capabilities: BackendCapabilities | null;
  onComplete: () => void;
}

const TOTAL_STEPS = 8;

export function OnboardingFlow({ uid, email, capabilities, onComplete }: OnboardingFlowProps) {
  const [step, setStep] = useState(1);
  const [displayName, setDisplayName] = useState(() => generateAnonymousAlias());
  const [dob, setDob] = useState('');
  const [ageError, setAgeError] = useState('');
  const [privateGender, setPrivateGender] = useState<Gender>('man');
  const [preferredGender, setPreferredGender] = useState<Gender>('woman');
  const [languages, setLanguages] = useState<string[]>(['English', 'Hinglish']);
  const [intentions, setIntentions] = useState<string[]>(['Casual conversation']);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [acceptedGuidelines, setAcceptedGuidelines] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  function toggleItem(list: string[], value: string, setter: (next: string[]) => void) {
    if (list.includes(value)) {
      if (list.length === 1) return;
      setter(list.filter((i) => i !== value));
    } else {
      setter([...list, value].slice(0, 10));
    }
  }

  function handleNext() {
    if (step === 2) {
      if (!isAdultDob(dob)) {
        setAgeError('You must be 18 or older to use TalkMate. Please enter a valid date of birth.');
        return;
      }
      setAgeError('');
    }
    if (step === 3) {
      setPreferredGender(privateGender === 'man' ? 'woman' : 'man');
    }
    setStep((s) => Math.min(TOTAL_STEPS, s + 1));
  }

  async function handleFinish() {
    setSaving(true);
    setSaveError('');
    try {
      await completeOnboarding({
        uid,
        email,
        privateDisplayName: displayName,
        dobProvided: dob,
        privateGender,
        preferredGender,
        preferredLanguages: languages,
        conversationIntentions: intentions,
        ageProviderConfigured: Boolean(capabilities?.ageProviderConfigured),
        ageProviderName: capabilities?.ageProviderName || 'unconfigured',
      });
      onComplete();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to save onboarding details.');
    } finally {
      setSaving(false);
    }
  }

  const canAdvance =
    (step !== 7 || (acceptedPrivacy && acceptedGuidelines)) &&
    (step !== 1 || displayName.trim().length >= 2);

  return (
    <div className="min-h-screen bg-[#F8F7FC] flex flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-xl">
        <div className="flex items-center justify-between mb-6 text-sm">
          <span className="font-display font-extrabold text-[#19172B]">
            Talk<span className="text-[#7257E8]">Mate</span>
          </span>
          <span className="font-mono text-xs text-[#848297] tabular-nums">
            Step {step} of {TOTAL_STEPS}
          </span>
        </div>

        <div className="h-1.5 w-full rounded-full bg-[#19172B]/[0.08] overflow-hidden mb-8">
          <div
            className="h-full bg-[#7257E8] transition-all duration-300"
            style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
          />
        </div>

        <div className="bg-white border border-[#19172B]/[0.08] rounded-3xl p-7 md:p-9 shadow-sm min-h-[340px] flex flex-col">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2 }}
              className="flex-1"
            >
              {step === 1 && (
                <div className="space-y-4">
                  <h1 className="font-display text-2xl font-bold text-[#19172B]">
                    Welcome to TalkMate
                  </h1>
                  <p className="text-sm text-[#848297] leading-relaxed">
                    Choose a private nickname for your dashboard. Conversations always use temporary aliases so your identity stays protected.
                  </p>
                  <div className="pt-2">
                    <label htmlFor="onb-name" className="block text-sm font-medium text-[#19172B] mb-1.5">
                      Private nickname
                    </label>
                    <input
                      id="onb-name"
                      type="text"
                      maxLength={40}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full rounded-xl border border-[#19172B]/15 bg-[#F8F7FC] px-4 py-3 text-sm text-[#19172B] focus:outline-none focus:ring-2 focus:ring-[#7257E8]"
                    />
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <h1 className="font-display text-2xl font-bold text-[#19172B]">
                    Adult 18+ Eligibility
                  </h1>
                  <p className="text-sm text-[#848297] leading-relaxed">
                    TalkMate is strictly for adults aged 18 or older. Your date of birth is kept private and never displayed to others.
                  </p>
                  <div>
                    <label htmlFor="onb-dob" className="block text-sm font-medium text-[#19172B] mb-1.5">
                      Date of birth
                    </label>
                    <input
                      id="onb-dob"
                      type="date"
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                      className="w-full rounded-xl border border-[#19172B]/15 bg-[#F8F7FC] px-4 py-3 text-sm text-[#19172B] focus:outline-none focus:ring-2 focus:ring-[#7257E8]"
                    />
                    {ageError && <p className="mt-2 text-xs text-[#E45C65]">{ageError}</p>}
                  </div>
                  <div className="rounded-2xl bg-[#FF8F9E]/10 border border-[#FF8F9E]/30 p-4 flex items-start gap-3 text-xs text-[#19172B] leading-relaxed">
                    <ShieldAlert className="w-4 h-4 text-[#E45C65] shrink-0 mt-0.5" />
                    <div>
                      <strong className="font-semibold">Age-assurance status:</strong>{' '}
                      {capabilities?.ageProviderConfigured
                        ? `Connected to ${capabilities.ageProviderName}. Your declaration will be queued for independent verification.`
                        : 'No third-party age-verification provider is configured yet (AGE_VERIFICATION_PROVIDER / AGE_VERIFICATION_API_KEY). A self-declared date of birth is NOT treated as independently verified and will not unlock production random matching.'}
                    </div>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-4">
                  <h1 className="font-display text-2xl font-bold text-[#19172B]">
                    Private Gender Selection
                  </h1>
                  <p className="text-sm text-[#848297] leading-relaxed">
                    This stays completely private and is used solely for compatible matching.
                  </p>
                  <div className="grid grid-cols-2 gap-4 pt-2">
                    {(['man', 'woman'] as Gender[]).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setPrivateGender(g)}
                        className={`p-5 rounded-2xl border text-left transition-all ${
                          privateGender === g
                            ? 'border-[#7257E8] bg-[#7257E8]/[0.06] ring-2 ring-[#7257E8]/20'
                            : 'border-[#19172B]/12 bg-[#F8F7FC] hover:border-[#19172B]/25'
                        }`}
                      >
                        <div className="font-display text-base font-semibold text-[#19172B] capitalize">
                          {g}
                        </div>
                        <div className="text-xs text-[#848297] mt-1">Kept private</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {step === 4 && (
                <div className="space-y-4">
                  <h1 className="font-display text-2xl font-bold text-[#19172B]">
                    Matching Preference
                  </h1>
                  <p className="text-sm text-[#848297] leading-relaxed">
                    TalkMate&apos;s initial matching pairs mutually compatible adults.
                  </p>
                  <div className="rounded-2xl border border-[#7257E8] bg-[#7257E8]/[0.06] p-5">
                    <div className="font-display text-base font-semibold text-[#19172B]">
                      {privateGender === 'man' ? 'Man seeking women' : 'Woman seeking men'}
                    </div>
                    <p className="mt-1 text-xs text-[#848297]">
                      Both users must match each other&apos;s preference and share at least one language.
                    </p>
                  </div>
                </div>
              )}

              {step === 5 && (
                <div className="space-y-4">
                  <h1 className="font-display text-2xl font-bold text-[#19172B]">
                    Preferred Languages
                  </h1>
                  <p className="text-sm text-[#848297]">Select one or more languages you are comfortable chatting in.</p>
                  <div className="flex flex-wrap gap-2.5 pt-2">
                    {SUPPORTED_LANGUAGES.map((lang) => {
                      const active = languages.includes(lang);
                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => toggleItem(languages, lang, setLanguages)}
                          className={`px-4 py-2 rounded-xl text-sm font-medium border transition-colors ${
                            active
                              ? 'bg-[#7257E8] text-white border-[#7257E8]'
                              : 'bg-[#F8F7FC] text-[#19172B] border-[#19172B]/12 hover:border-[#7257E8]/50'
                          }`}
                        >
                          {lang}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {step === 6 && (
                <div className="space-y-4">
                  <h1 className="font-display text-2xl font-bold text-[#19172B]">
                    Conversation Intention
                  </h1>
                  <p className="text-sm text-[#848297]">Choose what brings you to TalkMate today.</p>
                  <div className="space-y-2.5 pt-1">
                    {CONVERSATION_INTENTIONS.map((intent) => {
                      const active = intentions.includes(intent);
                      return (
                        <button
                          key={intent}
                          type="button"
                          onClick={() => toggleItem(intentions, intent, setIntentions)}
                          className={`w-full px-4 py-3 rounded-xl border flex items-center justify-between text-sm font-medium transition-colors ${
                            active
                              ? 'border-[#7257E8] bg-[#7257E8]/[0.06] text-[#19172B]'
                              : 'border-[#19172B]/12 bg-[#F8F7FC] text-[#19172B] hover:border-[#19172B]/25'
                          }`}
                        >
                          <span>{intent}</span>
                          {active && <Check className="w-4 h-4 text-[#7257E8]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {step === 7 && (
                <div className="space-y-4">
                  <h1 className="font-display text-2xl font-bold text-[#19172B]">
                    Privacy & Community Terms
                  </h1>
                  <p className="text-sm text-[#848297]">
                    Please review and agree before entering TalkMate.
                  </p>
                  <div className="space-y-3 pt-2">
                    <label className="flex items-start gap-3 p-4 rounded-2xl border border-[#19172B]/12 bg-[#F8F7FC] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={acceptedPrivacy}
                        onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                        className="mt-1 accent-[#7257E8] w-4 h-4"
                      />
                      <span className="text-sm text-[#19172B] leading-relaxed">
                        I accept the Privacy Policy and understand that my personal details remain private while I should avoid sharing numbers, OTPs, or sensitive data.
                      </span>
                    </label>
                    <label className="flex items-start gap-3 p-4 rounded-2xl border border-[#19172B]/12 bg-[#F8F7FC] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={acceptedGuidelines}
                        onChange={(e) => setAcceptedGuidelines(e.target.checked)}
                        className="mt-1 accent-[#7257E8] w-4 h-4"
                      />
                      <span className="text-sm text-[#19172B] leading-relaxed">
                        I agree to follow the Community Guidelines and treat everyone respectfully.
                      </span>
                    </label>
                  </div>
                </div>
              )}

              {step === 8 && (
                <div className="space-y-4 text-center py-4">
                  <div className="w-14 h-14 rounded-2xl bg-[#24A06B]/10 text-[#24A06B] flex items-center justify-center mx-auto">
                    <Check className="w-7 h-7" />
                  </div>
                  <h1 className="font-display text-2xl font-bold text-[#19172B]">
                    You&apos;re Ready to Enter
                  </h1>
                  <p className="text-sm text-[#848297] max-w-sm mx-auto leading-relaxed">
                    Welcome, <strong className="text-[#19172B]">{displayName}</strong>. Your private preferences and safety settings will be saved securely in Cloud Firestore.
                  </p>
                  {saveError && (
                    <p className="text-xs text-[#E45C65] pt-2">{saveError}</p>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="mt-8 pt-5 border-t border-[#19172B]/[0.08] flex items-center justify-between">
            <button
              type="button"
              disabled={step === 1 || saving}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#848297] hover:text-[#19172B] disabled:opacity-30 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>

            {step < TOTAL_STEPS ? (
              <button
                type="button"
                disabled={!canAdvance}
                onClick={handleNext}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#7257E8] hover:bg-[#5E43D6] disabled:opacity-40 text-white text-sm font-semibold transition-colors"
              >
                Continue
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={handleFinish}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#7257E8] hover:bg-[#5E43D6] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
              >
                {saving ? 'Saving...' : 'Enter Dashboard'}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
