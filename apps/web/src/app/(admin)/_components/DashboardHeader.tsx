'use client';

import Link from 'next/link';
import { LogOut, Menu, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Logo } from '@/components/Logo';

export type PortalType = 'builder' | 'subcontractor';

export interface PortalHeaderProps {
  /** Which portal this header represents */
  portalType: PortalType;
  /** User display name shown in header */
  userName?: string;
  /** Optional subtitle (e.g. "— John Smith (Site Manager)") */
  subtitle?: string;
  /** Called when Sign Out is clicked */
  onSignOut?: () => void;
  /** Optional content to render between logo area and user/sign-out (e.g. NotificationBell) */
  rightSlot?: React.ReactNode;
  /** Home URL for logo link (default "/") */
  homeHref?: string;
  /** Optional class name for the header element */
  className?: string;
  /** Whether mobile menu is open; pass with onMobileMenuToggle for the hamburger button */
  mobileMenuOpen?: boolean;
  /** Called when mobile menu button is clicked */
  onMobileMenuToggle?: () => void;
}

const portalLabel: Record<PortalType, string> = {
  builder: 'Builder Portal',
  subcontractor: 'Subcontractor Portal',
};

export function PortalHeader({
  portalType,
  userName,
  subtitle,
  onSignOut,
  rightSlot,
  homeHref = '/',
  className,
  mobileMenuOpen = false,
  onMobileMenuToggle,
}: PortalHeaderProps) {
  return (
    <header
      className={cn(
        'sticky top-0 z-50 bg-emerald-600 border-b border-emerald-700',
        className
      )}
    >
      <div className=" mx-auto px-4 h-20 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Link href={homeHref as any} className="flex items-center gap-3">
            <Logo width={120} whiteText />
          </Link>
          <span className="text-white/90 text-base font-bold hidden sm:inline">
            | {portalLabel[portalType]}
            {subtitle && (
              <span className="text-white/70 font-normal text-sm ml-1">
                {subtitle}
              </span>
            )}
          </span>
        </div>

        <div className="flex items-center gap-4">
          {rightSlot ? (
            <div className="flex items-center gap-4 text-white [&_button]:text-white [&_button:hover]:bg-white/10 [&_button:hover]:text-white [&_a]:text-white [&_a:hover]:bg-white/10 [&_a:hover]:text-white [&_svg]:text-white">
              {rightSlot}
            </div>
          ) : null}
          {userName && (
            <span className="text-base font-bold text-white/90 hidden md:inline">
              {userName}
            </span>
          )}
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="hidden md:flex items-center gap-2 h-9 px-4 rounded-md text-base font-bold text-white hover:bg-white/10 transition-colors"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          )}
          {onMobileMenuToggle && (
            <button
              type="button"
              className="md:hidden p-2 text-white hover:bg-white/10 rounded-md transition-colors"
              onClick={onMobileMenuToggle}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
