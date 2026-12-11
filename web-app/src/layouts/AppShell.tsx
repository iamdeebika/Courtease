import { useState, type ReactNode } from 'react';
import { Navbar } from '../components/Navbar';
import { Sidebar } from '../components/Sidebar';
import type { UserRole } from '../types';

export interface AppShellProps {
  title: string;
  role: UserRole;
  userName?: string;
  userSubtitle?: string;
  unreadCount?: number;
  onSignOut?: () => void;
  children: ReactNode;
}

export function AppShell({
  title,
  role,
  userName = 'CourtEase User',
  userSubtitle = 'Signed in',
  unreadCount = 0,
  onSignOut,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-ce-bg text-ce-navy">
      <Sidebar
        role={role}
        userName={userName}
        userSubtitle={userSubtitle}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="lg:pl-64 flex flex-col min-h-screen">
        <Navbar
          title={title}
          role={role}
          unreadCount={unreadCount}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onSignOut={onSignOut}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
