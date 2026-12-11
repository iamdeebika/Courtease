import { Bell, LogOut, Menu, UserCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { UserRole } from '../types';
import { Badge } from './ui/Badge';

interface NavbarProps {
  title: string;
  role: UserRole;
  unreadCount?: number;
  onOpenMobileMenu: () => void;
  onSignOut?: () => void;
}

export function Navbar({
  title,
  role,
  unreadCount = 0,
  onOpenMobileMenu,
  onSignOut,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur border-b border-ce-border px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden rounded-xl border border-ce-border p-2 text-ce-navy hover:bg-ce-chip transition-colors cursor-pointer"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="text-base sm:text-lg font-bold text-ce-navy truncate">{title}</h1>
        <Badge tone="mint" className="hidden sm:inline-flex capitalize">
          {role}
        </Badge>
      </div>

      <div className="flex items-center gap-2">
        <Link
          to="/notifications"
          aria-label="Notifications"
          className="relative rounded-xl p-2 text-ce-muted hover:bg-ce-chip hover:text-ce-navy transition-colors"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-ce-red text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white tabular-nums">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Link>

        <Link
          to="/profile"
          aria-label="Profile"
          className="rounded-xl p-2 text-ce-muted hover:bg-ce-chip hover:text-ce-navy transition-colors"
        >
          <UserCircle2 className="h-5 w-5" />
        </Link>

        {onSignOut && (
          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sign out"
            className="rounded-xl p-2 text-ce-muted hover:bg-ce-red-bg hover:text-ce-red transition-colors cursor-pointer"
          >
            <LogOut className="h-5 w-5" />
          </button>
        )}
      </div>
    </header>
  );
}
