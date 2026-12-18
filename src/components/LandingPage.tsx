import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, ChevronDown, ShieldCheck, PhoneCall, MessageSquare, UserX } from 'lucide-react';
import type { AppRoute } from '../types';

interface LandingPageProps {
  onNavigate: (route: AppRoute) => void;
  isAuthenticated: boolean;
}

const FAQS = [
  {
    q: 'Does TalkMate show my real name, photo, or phone number?',
    a: 'No. Conversations use temporary anonymous aliases like Stranger 247. Your email, real name, date of birth, gender, and account ID are never shown to other users.',
  },
  {
    q: 'Who can join TalkMate?',
    a: 'TalkMate is strictly for adults aged 18 and above in India. Access to open random matching requires third-party adult age-assurance verification once configured.',
  },
  {
    q: 'Are voice calls automatic or video enabled?',
    a: 'Video calling is intentionally not included. Voice calls are optional, audio-only, and require explicit acceptance from both participants before connecting.',
  },
  {
    q: 'How does TalkMate handle unwanted behaviour?',
    a: 'Every conversation gives you one-tap controls to leave, block, or report. Blocking immediately ends the session and prevents future matching with that account.',
  },
  {
    q: 'Can anonymous chatting completely prevent screenshots or recording?',
    a: 'No platform can guarantee that someone will not use an external camera or recording tool. That is why we remind users never to share personal numbers, OTPs, photos, or sensitive details.',
  },
];

export function LandingPage({ onNavigate, isAuthenticated }: LandingPageProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="bg-[#F8F7FC]">
      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-5 md:px-8 pt-12 pb-16 md:pt-20 md:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6"
          >
            <p className="text-sm font-medium text-[#7257E8] mb-4">
              Talk First. Connect Naturally. · Adults 18+
            </p>
            <h1 className="font-display text-[clamp(2.25rem,4.4vw,3.5rem)] leading-[1.08] font-extrabold tracking-[-0.025em] text-[#19172B] text-balance">
              Sometimes, All You Need Is Someone to Talk To.
            </h1>
            <p className="mt-5 text-base md:text-lg text-[#848297] leading-relaxed max-w-xl">
              Meet someone new, share your thoughts, and enjoy meaningful conversations without revealing your identity.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate(isAuthenticated ? 'dashboard' : 'register')}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl bg-[#7257E8] hover:bg-[#5E43D6] text-white font-semibold text-sm transition-colors shadow-lg shadow-[#7257E8]/20 whitespace-nowrap"
              >
                START TALKING
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('how-it-works')}
                className="px-6 py-3.5 rounded-2xl bg-white hover:bg-[#F1EFFA] text-[#19172B] font-semibold text-sm border border-[#19172B]/10 transition-colors whitespace-nowrap"
              >
                HOW IT WORKS
              </button>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#848297]">
              <span>No public profiles</span>
              <span aria-hidden="true">·</span>
              <span>Audio-only optional calls</span>
              <span aria-hidden="true">·</span>
              <span>Leave or block anytime</span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6"
          >
            <div className="rounded-3xl overflow-hidden bg-[#EDEAF9] border border-[#19172B]/[0.07] shadow-xl shadow-[#7257E8]/[0.08] aspect-[16/10]">
              <img
                src="/src/assets/images/hero_conversation_1797624879976.jpg"
                alt="Illustration of two adults having a private conversation through smartphones"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover scale-[1.2]"
              />
            </div>
          </motion.div>
        </div>
      </section>

      {/* Section A: How TalkMate Works */}
      <section className="bg-white border-y border-[#19172B]/[0.07] py-16 md:py-24">
        <div className="max-w-6xl mx-auto px-5 md:px-8">
          <div className="max-w-2xl mb-12">
            <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-[#19172B]">
              How TalkMate Works
            </h2>
            <p className="mt-3 text-[#848297] leading-relaxed">
              Five simple steps from signing in to a calm, respectful conversation.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
            {[
              { step: '01', title: 'Join TalkMate', desc: 'Create an account with Google or email. No profile photo required.' },
              { step: '02', title: 'Select preferences', desc: 'Choose your language, conversation mood, and private matching preference.' },
              { step: '03', title: 'Connect compatibly', desc: 'Match mutually with an available, eligible stranger.' },
              { step: '04', title: 'Chat anonymously', desc: 'Start texting as a temporary alias like Stranger 247.' },
              { step: '05', title: 'Optional voice call', desc: 'Request a private audio call only if both people accept.' },
            ].map((item) => (
              <div key={item.step} className="pt-5 border-t border-[#19172B]/10">
                <span className="font-mono text-xs font-semibold text-[#7257E8] tabular-nums">
                  {item.step}
                </span>
                <h3 className="font-display text-base font-semibold text-[#19172B] mt-2">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-sm text-[#848297] leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section B: Privacy First */}
      <section className="max-w-6xl mx-auto px-5 md:px-8 py-16 md:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5">
            <div className="rounded-3xl overflow-hidden bg-white border border-[#19172B]/[0.07] aspect-[4/3]">
              <img
                src="/src/assets/images/privacy_sanctuary_1797624881572.jpg"
                alt="Frosted glass geometric layers protecting a violet speech wave emblem"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
          <div className="lg:col-span-7">
            <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-[#19172B]">
              Privacy First, by Architecture
            </h2>
            <p className="mt-3 text-[#848297] leading-relaxed max-w-xl">
              Personal account details are isolated from conversations so strangers only ever see your temporary conversation alias.
            </p>
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
              {[
                { icon: UserX, title: 'No public profiles', body: 'No searchable directory, bio wall, or follower feed.' },
                { icon: ShieldCheck, title: 'No visible phone numbers', body: 'Built-in reminders warn if a message contains numbers or email IDs.' },
                { icon: MessageSquare, title: 'No photo browsing', body: 'Conversations begin with thoughts and words, never swipe cards.' },
                { icon: PhoneCall, title: 'No compulsory disclosure', body: 'Stay anonymous for as long as you wish. Mutual reconnect is optional.' },
              ].map((feature) => (
                <div key={feature.title} className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#7257E8]/10 text-[#7257E8] flex items-center justify-center shrink-0">
                    <feature.icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-[#19172B]">
                      {feature.title}
                    </h3>
                    <p className="mt-1 text-sm text-[#848297] leading-relaxed">
                      {feature.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Section C: Your Comfort Matters */}
      <section className="max-w-6xl mx-auto px-5 md:px-8 pb-16 md:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 order-2 lg:order-1">
            <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-[#19172B]">
              Your Comfort Matters
            </h2>
            <p className="mt-3 text-[#848297] leading-relaxed max-w-xl">
              Every session is built around mutual consent and instant exits. You decide how far any conversation goes.
            </p>
            <div className="mt-8 space-y-5">
              {[
                { title: 'Accept or decline voice calls', desc: 'Voice requests ring privately with clear Accept and Decline choices. Mute or disconnect at any moment.' },
                { title: 'Leave conversations anytime', desc: 'One tap ends the session immediately without needing to explain yourself.' },
                { title: 'Block and report unwanted behaviour', desc: 'Blocking stops future matches permanently. Reports reach our moderation review queue with human oversight.' },
              ].map((row) => (
                <div key={row.title} className="pb-5 border-b border-[#19172B]/[0.08]">
                  <h3 className="font-display text-base font-semibold text-[#19172B]">
                    {row.title}
                  </h3>
                  <p className="mt-1 text-sm text-[#848297] leading-relaxed">{row.desc}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="lg:col-span-5 order-1 lg:order-2">
            <div className="rounded-3xl overflow-hidden bg-white border border-[#19172B]/[0.07] aspect-[4/3]">
              <img
                src="/src/assets/images/voice_resonance_1797624881475.jpg"
                alt="Soft violet and coral audio waveforms flowing gracefully between two minimalist shapes"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section D: FAQ */}
      <section className="max-w-3xl mx-auto px-5 md:px-8 py-12">
        <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-[#19172B] text-center mb-10">
          Frequently Asked Questions
        </h2>
        <div className="bg-white border border-[#19172B]/[0.08] rounded-3xl divide-y divide-[#19172B]/[0.08] overflow-hidden">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left hover:bg-[#F8F7FC]/60 transition-colors"
                >
                  <span className="font-display text-sm md:text-base font-semibold text-[#19172B]">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#848297] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#7257E8]' : ''
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <p className="px-6 pb-5 text-sm text-[#848297] leading-relaxed">
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        <div className="mt-14 text-center">
          <button
            type="button"
            onClick={() => onNavigate(isAuthenticated ? 'dashboard' : 'register')}
            className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl bg-[#7257E8] hover:bg-[#5E43D6] text-white font-semibold text-sm transition-colors shadow-lg shadow-[#7257E8]/20"
          >
            Start a Private Conversation
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    </div>
  );
}
