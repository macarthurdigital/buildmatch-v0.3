import { type ReactNode, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { useUnreadMessages } from '@/hooks/useUnreadMessages';
import { useBuilderPendingActions } from '@/hooks/useBuilderPendingActions';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Building2, 
  HardHat, 
  LayoutDashboard, 
  Briefcase, 
  FileText, 
  Star, 
  User, 
  LogOut,
  Menu,
  X,
  Heart,
  Crown,
  MessageSquare,
  Gift,
  FolderOpen
} from 'lucide-react';
import { cn } from '@/lib/utils';
import NotificationBell from './NotificationBell';
import { SupportChatWidget } from '@/components/support/SupportChatWidget';


interface PortalLayoutProps {
  children: ReactNode;
  type: 'builder' | 'subcontractor';
}

export default function PortalLayout({ children, type }: PortalLayoutProps) {
  const { profile, signOut, hasDualAccess } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  // Always call hooks unconditionally to follow React rules of hooks
  const { unreadCount } = useUnreadMessages();
  const { pendingCount: builderPendingCount } = useBuilderPendingActions();
  
  // Only use builder pending count for builder portal
  const effectivePendingCount = type === 'builder' ? builderPendingCount : 0;

  const handleSignOut = async () => {
    await signOut();
    router.push('/');
  };

  const otherPortalType = type === 'builder' ? 'subcontractor' : 'builder';
  const otherPortalLabel = type === 'builder' ? 'Switch to Subcontractor Portal' : 'Switch to Builder Portal';
  const otherPortalPath = type === 'builder' ? '/subcontractor/dashboard' : '/builder/dashboard';

  const builderNavItems = [
    { href: '/builder/dashboard', label: 'Dashboard', icon: LayoutDashboard, badge: 0 },
    { href: '/builder/company', label: 'Company', icon: Building2, badge: 0 },
    { href: '/builder/projects', label: 'Projects', icon: FolderOpen, badge: 0 },
    { href: '/builder/jobs', label: 'My Jobs', icon: Briefcase, badge: effectivePendingCount },
    { href: '/builder/messages', label: 'Messages', icon: MessageSquare, badge: unreadCount },
    { href: '/builder/preferred-contacts', label: 'Preferred Contacts', icon: Heart, badge: 0 },
    { href: '/builder/reviews', label: 'Reviews', icon: Star, badge: 0 },
    { href: '/builder/profile', label: 'Profile', icon: User, badge: 0 },
    { href: '/builder/premium', label: 'Subscription', icon: Crown, badge: 0 },
    { href: '/referrals', label: 'Refer a Friend', icon: Gift, badge: 0 },
  ];

  const subcontractorNavItems = [
    { href: '/subcontractor/dashboard', label: 'Dashboard', icon: LayoutDashboard, badge: 0 },
    { href: '/subcontractor/my-jobs', label: 'My Jobs', icon: Briefcase, badge: 0 },
    { href: '/subcontractor/jobs', label: 'Available Jobs', icon: FileText, badge: 0 },
    { href: '/subcontractor/my-bids', label: 'My Bids', icon: FileText, badge: 0 },
    { href: '/subcontractor/messages', label: 'Messages', icon: MessageSquare, badge: unreadCount },
    { href: '/subcontractor/reviews', label: 'My Reviews', icon: Star, badge: 0 },
    { href: '/subcontractor/profile', label: 'Profile', icon: User, badge: 0 },
    { href: '/subcontractor/premium', label: 'Subscription', icon: Crown, badge: 0 },
    { href: '/referrals', label: 'Refer a Friend', icon: Gift, badge: 0 },
  ];

  const navItems = type === 'builder' ? builderNavItems : subcontractorNavItems;
  const Icon = type === 'builder' ? Building2 : HardHat;

  const mainNavLinks = [
    { name: "How It Works", href: "/how-it-works" },
    { name: "Pricing", href: "/pricing" },
    { name: "About", href: "/about" },
    { name: "Contact", href: "/contact" },
  ];

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card border-b border-border">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-foreground flex items-center justify-center">
                <span className="text-background font-bold text-sm">B</span>
              </div>
              <span className="font-bold text-lg">BuildMatch</span>
            </Link>
            <span className="text-muted-foreground text-sm hidden sm:inline">
              | {type === 'builder' ? 'Builder Portal' : 'Subcontractor Portal'}
            </span>
            
            {/* Main Navigation Links - Desktop */}
            <nav className="hidden lg:flex items-center gap-6 ml-4">
              {mainNavLinks.map((link) => (
                <Link
                  key={link.name}
                  href={link.href as any}
                  className={cn(
                    "text-sm font-medium transition-colors hover:text-foreground",
                    pathname === link.href
                      ? "text-foreground"
                      : "text-muted-foreground"
                  )}
                >
                  {link.name}
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-4">
            <NotificationBell />
            <span className="text-sm text-muted-foreground hidden md:inline">
              {profile?.full_name}
            </span>
            <Button variant="ghost" size="sm" onClick={handleSignOut} className="hidden md:flex">
              <LogOut className="h-4 w-4 mr-2" />
              Sign Out
            </Button>
            <Button
              variant="ghost" 
              size="icon" 
              className="md:hidden"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar - Desktop */}
        <aside className="hidden md:flex w-64 flex-col border-r border-border min-h-[calc(100vh-4rem)] bg-card/50">
          <nav className="flex-1 p-4 space-y-1">
            {navItems.map((item) => {
              const ItemIcon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href as any}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                    isActive 
                      ? 'bg-primary text-primary-foreground' 
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                  )}
                >
                  <ItemIcon className="h-4 w-4" />
                  <span className="flex-1">{item.label}</span>
                  {item.badge > 0 && (
                    <Badge 
                      variant="destructive" 
                      className="h-5 min-w-5 flex items-center justify-center p-0 text-xs"
                    >
                      {item.badge > 99 ? '99+' : item.badge}
                    </Badge>
                  )}
                </Link>
              );
            })}
          </nav>
          
          {/* Dual Access Portal Switch */}
          {hasDualAccess && (
            <div className="p-4 border-t border-border">
              <Link
                href={otherPortalPath as any}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-accent hover:bg-accent/10 transition-colors"
              >
                {type === 'builder' ? <HardHat className="h-4 w-4" /> : <Building2 className="h-4 w-4" />}
                {otherPortalLabel}
              </Link>
            </div>
          )}
        </aside>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 md:hidden">
            <div className="fixed inset-0 bg-background/80 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
            <div className="fixed top-16 left-0 right-0 bg-card border-b border-border p-4 max-h-[calc(100vh-4rem)] overflow-y-auto">
              {/* Main Navigation Links */}
              <div className="flex flex-wrap gap-2 pb-3 mb-3 border-b border-border">
                {mainNavLinks.map((link) => (
                  <Link
                    key={link.name}
                    href={link.href as any}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "text-sm font-medium px-3 py-1.5 rounded-md transition-colors",
                      pathname === link.href
                        ? "bg-secondary text-foreground"
                        : "text-muted-foreground hover:bg-secondary/50"
                    )}
                  >
                    {link.name}
                  </Link>
                ))}
              </div>
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const ItemIcon = item.icon;
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href as any}
                      onClick={() => setMobileMenuOpen(false)}
                      className={cn(
                        'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                        isActive 
                          ? 'bg-primary text-primary-foreground' 
                          : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                      )}
                    >
                      <ItemIcon className="h-4 w-4" />
                      <span className="flex-1">{item.label}</span>
                      {item.badge > 0 && (
                        <Badge 
                          variant="destructive" 
                          className="h-5 min-w-5 flex items-center justify-center p-0 text-xs"
                        >
                          {item.badge > 99 ? '99+' : item.badge}
                        </Badge>
                      )}
                    </Link>
                  );
                })}
                {hasDualAccess && (
                  <Link
                    href={otherPortalPath as any}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-accent hover:bg-accent/10"
                  >
                    {type === 'builder' ? <HardHat className="h-4 w-4" /> : <Building2 className="h-4 w-4" />}
                    {otherPortalLabel}
                  </Link>
                )}
                <button
                  onClick={handleSignOut}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-destructive hover:bg-destructive/10 w-full"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              </nav>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 p-6">
          {children}
        </main>
      </div>

      {/* Support Chat Widget */}
      <SupportChatWidget />
    </div>
  );
}
