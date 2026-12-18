import type { ReactNode } from 'react';
import {
  Home,
  MessageCircle,
  Users,
  Bell,
  Settings,
  ShieldCheck,
  LogOut,
  HelpCircle,
} from 'lucide-react';
import type { AppRoute, UserProfile } from '../types';

interface AppShellProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  profile: UserProfile | null;
  unreadNotifications: number;
  isAdmin: boolean;
  onSignOut: () => void;
  children: ReactNode;
}

export function AppShell({
  currentRoute,
  onNavigate,
  profile,
  unreadNotifications,
  isAdmin,
  onSignOut,
  children,
}: AppShellProps) {
  const navItems: { route: AppRoute; label: string; icon: typeof Home; badge?: number }[] = [
    { route: 'dashboard', label: 'Home', icon: Home },
    { route: 'chat', label: 'Chat', icon: MessageCircle },
    { route: 'connections', label: 'Connections', icon: Users },
    { route: 'notifications', label: 'Alerts', icon: Bell, badge: unreadNotifications },
    { route: 'settings', label: 'Settings', icon: Settings },
  ];

  const isFullScreenChat = currentRoute === 'chat' || currentRoute === 'voice';

  return (
    <div className="min-h-screen bg-[#F8F7FC] text-[#19172B] flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col w-64 shrink-0 bg-white border-r border-[#19172B]/[0.07] sticky top-0 h-screen p-5">
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="font-display text-xl font-extrabold tracking-tight text-left text-[#19172B] px-3 py-2 mb-6"
        >
          Talk<span className="text-[#7257E8]">Mate</span>
        </button>

        <nav aria-label="Workspace navigation" className="space-y-1 flex-1">
          {navItems.map((item) => {
            const active = currentRoute === item.route;
            const Icon = item.icon;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => onNavigate(item.route)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#7257E8]/10 text-[#7257E8]'
                    : 'text-[#848297] hover:bg-[#F8F7FC] hover:text-[#19172B]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4" />
                  {item.label}
                </span>
                {item.badge ? (
                  <span className="font-mono text-[11px] font-semibold text-[#7257E8] tabular-nums">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}

          <div className="pt-4 mt-4 border-t border-[#19172B]/[0.07] space-y-1">
            <button
              type="button"
              onClick={() => onNavigate('help')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                currentRoute === 'help'
                  ? 'bg-[#7257E8]/10 text-[#7257E8]'
                  : 'text-[#848297] hover:bg-[#F8F7FC] hover:text-[#19172B]'
              }`}
            >
              <HelpCircle className="w-4 h-4" />
              Help & Safety
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  currentRoute === 'admin'
                    ? 'bg-[#7257E8]/10 text-[#7257E8]'
                    : 'text-[#848297] hover:bg-[#F8F7FC] hover:text-[#19172B]'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                Admin Console
              </button>
            )}
          </div>
        </nav>

        <div className="pt-4 border-t border-[#19172B]/[0.07]">
          <div className="px-3 mb-3">
            <div className="text-xs text-[#848297]">Private nickname</div>
            <div className="text-sm font-semibold text-[#19172B] truncate">
              {profile?.privateDisplayName || 'TalkMate Member'}
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#848297] hover:bg-[#E45C65]/10 hover:text-[#E45C65] transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className={`flex-1 flex flex-col min-w-0 ${isFullScreenChat ? 'pb-0 md:pb-0' : 'pb-16 md:pb-0'}`}>
        {/* Mobile Top Bar (compact 52px) */}
        {!isFullScreenChat && (
          <header className="md:hidden sticky top-0 z-30 h-13 bg-white/90 backdrop-blur-md border-b border-[#19172B]/[0.07] px-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="font-display text-lg font-extrabold text-[#19172B]"
            >
              Talk<span className="text-[#7257E8]">Mate</span>
            </button>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => onNavigate('notifications')}
                className="relative w-10 h-10 flex items-center justify-center rounded-xl text-[#848297] hover:text-[#19172B]"
              >
                <Bell className="w-5 h-5" />
                {unreadNotifications > 0 && (
                  <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#FF8F9E]" />
                )}
              </button>
              <button
                type="button"
                aria-label="Settings"
                onClick={() => onNavigate('settings')}
                className="w-10 h-10 flex items-center justify-center rounded-xl text-[#848297] hover:text-[#19172B]"
              >
                <Settings className="w-5 h-5" />
              </button>
            </div>
          </header>
        )}

        <main className="flex-1 flex flex-col min-h-0">{children}</main>
      </div>

      {/* Mobile Bottom Navigation Bar (height 64px <= 15% of 844px) */}
      {!isFullScreenChat && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-[#19172B]/[0.08] grid grid-cols-5 items-center"
        >
          {navItems.map((item) => {
            const active = currentRoute === item.route;
            const Icon = item.icon;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => onNavigate(item.route)}
                className={`flex flex-col items-center justify-center h-full min-h-[44px] gap-1 transition-colors ${
                  active ? 'text-[#7257E8]' : 'text-[#848297]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium leading-none">{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}
