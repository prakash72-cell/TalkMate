import type { ReactNode } from 'react';
import type { AppRoute } from '../types';

interface PublicLayoutProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  isAuthenticated: boolean;
  children: ReactNode;
}

export function PublicLayout({
  currentRoute,
  onNavigate,
  isAuthenticated,
  children,
}: PublicLayoutProps) {
  const navItems: { label: string; route: AppRoute }[] = [
    { label: 'How It Works', route: 'how-it-works' },
    { label: 'Safety', route: 'safety' },
    { label: 'Guidelines', route: 'guidelines' },
    { label: 'Support', route: 'support' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7FC] text-[#19172B]">
      {/* Strict 3-zone top bar contract */}
      <header className="sticky top-0 z-30 bg-[#F8F7FC]/90 backdrop-blur-md border-b border-[#19172B]/[0.07]">
        <div className="max-w-6xl mx-auto px-5 md:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="font-display text-xl font-extrabold tracking-tight text-[#19172B] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7257E8] rounded-md"
          >
            Talk<span className="text-[#7257E8]">Mate</span>
          </button>

          {/* Zone 2: 4 clean single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#848297]"
          >
            {navItems.map((item) => (
              <button
                key={item.route}
                type="button"
                onClick={() => onNavigate(item.route)}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#19172B] ${
                  currentRoute === item.route
                    ? 'text-[#19172B] underline underline-offset-8 decoration-[#7257E8] decoration-2'
                    : ''
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single primary action */}
          <button
            type="button"
            onClick={() => onNavigate(isAuthenticated ? 'dashboard' : 'login')}
            className="px-5 py-2.5 rounded-xl bg-[#7257E8] hover:bg-[#5E43D6] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7257E8] focus-visible:ring-offset-2"
          >
            {isAuthenticated ? 'Open App' : 'Start Talking'}
          </button>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-white border-t border-[#19172B]/[0.07] mt-20">
        <div className="max-w-6xl mx-auto px-5 md:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
            <div className="md:col-span-2">
              <div className="font-display text-lg font-extrabold tracking-tight text-[#19172B]">
                Talk<span className="text-[#7257E8]">Mate</span>
              </div>
              <p className="mt-2 text-sm text-[#848297] max-w-sm leading-relaxed">
                Talk First. Connect Naturally. A calm, privacy-first space for adults 18+ in India to have respectful one-to-one conversations without revealing their identity.
              </p>
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold text-[#19172B] mb-3">Platform</h3>
              <ul className="space-y-2.5 text-sm text-[#848297]">
                <li>
                  <button type="button" onClick={() => onNavigate('how-it-works')} className="hover:text-[#19172B] transition-colors">
                    How It Works
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('safety')} className="hover:text-[#19172B] transition-colors">
                    Safety Center
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('guidelines')} className="hover:text-[#19172B] transition-colors">
                    Community Guidelines
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('admin-login')} className="hover:text-[#19172B] transition-colors">
                    Admin Console
                  </button>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold text-[#19172B] mb-3">Legal & Help</h3>
              <ul className="space-y-2.5 text-sm text-[#848297]">
                <li>
                  <button type="button" onClick={() => onNavigate('privacy')} className="hover:text-[#19172B] transition-colors">
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('terms')} className="hover:text-[#19172B] transition-colors">
                    Terms of Service
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('support')} className="hover:text-[#19172B] transition-colors">
                    Contact & Support
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-[#19172B]/[0.07] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#848297]">
            <span>© {new Date().getFullYear()} TalkMate. Adults 18+ only · India.</span>
            <span>Safety contact: safety@talkmate.example</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
