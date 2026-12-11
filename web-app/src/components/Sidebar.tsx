import type { ReactNode } from 'react';
import {
  BarChart3,
  Bell,
  Briefcase,
  ClipboardCheck,
  FilePlus2,
  FolderCheck,
  Gavel,
  History,
  KeyRound,
  Scale,
  Send,
  UserCheck,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import type { UserRole } from '../types';
import { cn } from '../utils/cn';

export interface NavItem {
  label: string;
  to: string;
  icon: ReactNode;
  end?: boolean;
}

export function getNavItemsForRole(role: UserRole): NavItem[] {
  const common: NavItem[] = [
    { label: 'Notifications', to: '/notifications', icon: <Bell className="h-4 w-4" /> },
    { label: 'Profile', to: '/profile', icon: <UserCircle2 className="h-4 w-4" /> },
  ];

  if (role === 'registry') {
    return [
      { label: 'Dashboard', to: '/registry', icon: <Scale className="h-4 w-4" />, end: true },
      { label: 'Account Requests', to: '/registry/accounts', icon: <UserCheck className="h-4 w-4" /> },
      { label: 'User Directory', to: '/registry/directory', icon: <Users className="h-4 w-4" /> },
      { label: 'Filing Queue', to: '/registry/queue', icon: <ClipboardCheck className="h-4 w-4" /> },
      { label: 'Case Allocation', to: '/registry/allocation', icon: <FolderCheck className="h-4 w-4" /> },
      { label: 'Notices', to: '/registry/notices', icon: <Send className="h-4 w-4" /> },
      { label: 'Audit Log', to: '/registry/audit', icon: <History className="h-4 w-4" /> },
      { label: 'Reports', to: '/registry/report', icon: <BarChart3 className="h-4 w-4" /> },
      ...common,
    ];
  }

  if (role === 'judge') {
    return [
      { label: 'Bench Dashboard', to: '/judge', icon: <Gavel className="h-4 w-4" />, end: true },
      { label: 'Assigned Cases', to: '/judge/cases', icon: <Briefcase className="h-4 w-4" /> },
      ...common,
    ];
  }

  return [
    { label: 'Dashboard', to: '/lawyer', icon: <Scale className="h-4 w-4" />, end: true },
    { label: 'File New Case', to: '/lawyer/cases/new', icon: <FilePlus2 className="h-4 w-4" /> },
    { label: 'Join with Code', to: '/lawyer/join', icon: <KeyRound className="h-4 w-4" /> },
    ...common,
  ];
}

interface SidebarProps {
  role: UserRole;
  userName: string;
  userSubtitle: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

function SidebarContent({
  role,
  userName,
  userSubtitle,
  onNavigate,
  onCloseMobile,
  showClose,
}: {
  role: UserRole;
  userName: string;
  userSubtitle: string;
  onNavigate?: () => void;
  onCloseMobile?: () => void;
  showClose?: boolean;
}) {
  const items = getNavItemsForRole(role);

  return (
    <div className="flex h-full flex-col bg-ce-navy text-white">
      <div className="flex h-16 items-center justify-between px-5 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-white/10 flex items-center justify-center text-ce-gold">
            <Scale className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight leading-none">CourtEase</p>
            <p className="text-[11px] text-white/60 mt-0.5 uppercase tracking-wider">
              {role === 'registry' ? 'Court Registry' : role === 'judge' ? 'Judicial Bench' : 'Advocate Portal'}
            </p>
          </div>
        </div>
        {showClose && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors duration-150',
                isActive
                  ? 'bg-ce-teal text-white shadow-xs'
                  : 'text-white/75 hover:bg-white/10 hover:text-white',
              )
            }
          >
            {item.icon}
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="rounded-xl bg-white/5 px-3 py-2.5 flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-ce-teal text-white text-xs font-bold flex items-center justify-center shrink-0">
            {userName
              .split(' ')
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase())
              .join('') || 'CE'}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">{userName}</p>
            <p className="text-xs text-white/65 truncate">{userSubtitle}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Sidebar({
  role,
  userName,
  userSubtitle,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col">
        <SidebarContent role={role} userName={userName} userSubtitle={userSubtitle} />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-ce-navy/50 backdrop-blur-[2px] animate-ce-fade"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-ce-elevated animate-ce-drawer">
            <SidebarContent
              role={role}
              userName={userName}
              userSubtitle={userSubtitle}
              showClose
              onCloseMobile={onCloseMobile}
              onNavigate={onCloseMobile}
            />
          </aside>
        </div>
      )}
    </>
  );
}
