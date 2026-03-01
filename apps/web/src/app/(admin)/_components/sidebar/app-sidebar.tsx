"use client"

import * as React from "react"
import {
  Building2,
  ClipboardList,
  Crown,
  Gift,
  HardHat,
  Heart,
  LayoutDashboard,
  Search,
  Star,
  User,
  MessageSquare,
  Briefcase,
  FolderOpen,
  LogOut,
  UserCircle,
  CreditCard,
  Calendar,
  FileText,
  Wrench,
  FolderKanban,
  Users,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"

import { NavItems } from "./nav-items"
import { NavUser } from "./nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"
import { useAuth } from "@/hooks/useAuth"
import { useBuilderPendingActions } from "@/hooks/useBuilderPendingActions"
import { useUnreadMessages } from "@/hooks/useUnreadMessages"
import { LogoIcon } from "@/components/Logo"

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  type?: "builder" | "subcontractor"
}

export function AppSidebar({ type, ...props }: AppSidebarProps) {
  const { profile, signOut, hasDualAccess } = useAuth()
  const router = useRouter()
  const { unreadCount } = useUnreadMessages()
  const { pendingCount: builderPendingCount } = useBuilderPendingActions()

  const effectivePendingCount = type === "builder" ? builderPendingCount : 0

  const handleSignOut = async () => {
    await signOut()
    router.push("/")
  }

  const otherPortalType = type === "builder" ? "subcontractor" : "builder"
  const otherPortalLabel =
    type === "builder"
      ? "Switch to Subcontractor Portal"
      : "Switch to Builder Portal"
  const otherPortalPath =
    type === "builder" ? "/subcontractor/dashboard" : "/builder/dashboard"

  const builderNavItems = [
    {
      href: "/builder/dashboard",
      label: "Dashboard",
      icon: LayoutDashboard,
      badge: 0,
    },
    { href: "/builder/company", label: "Company", icon: Building2, badge: 0 },
    { href: "/builder/capacity", label: "Capacity", icon: Users, badge: 0 },
    { href: "/builder/calendar", label: "Calendar", icon: Calendar, badge: 0 },
    { href: "/builder/documents", label: "Documents", icon: FileText, badge: 0 },
    {
      href: "/builder/projects",
      label: "Projects",
      icon: FolderOpen,
      badge: 0,
    },
    {
      href: "/builder/jobs",
      label: "My Jobs",
      icon: Briefcase,
      badge: effectivePendingCount,
    },
    {
      href: "/builder/tender",
      label: "Tenders",
      icon: Search,
      badge: 0,
    },
    {
      href: "/builder/messages",
      label: "Messages",
      icon: MessageSquare,
      badge: unreadCount,
    },
    {
      href: "/builder/preferred-contacts",
      label: "Preferred Contacts",
      icon: Heart,
      badge: 0,
    },
    { href: "/builder/reviews", label: "Reviews", icon: Star, badge: 0 },
    { href: "/builder/referrals", label: "Refer a Friend", icon: Gift, badge: 0 },
  ]

  const subcontractorNavItems = [
    {
      href: "/subcontractor/dashboard",
      label: "Dashboard",
      icon: LayoutDashboard,
      badge: 0,
    },
    {
      href: "/subcontractor/capacity",
      label: "Capacity",
      icon: Wrench,
      badge: 0,
    },
    {
      href: "/subcontractor/my-jobs",
      label: "My Jobs",
      icon: Briefcase,
      badge: 0,
      group: "Jobs",
    },
    {
      href: "/subcontractor/tender",
      label: "Tenders",
      icon: Search,
      badge: 0,
      group: "Jobs",
    },
    
    {
      href: "/subcontractor/jobs",
      label: "Available Jobs",
      icon: Search,
      badge: 0,
      group: "Jobs",
    },
    {
      href: "/subcontractor/documents",
      label: "Documents",
      icon: FileText,
      badge: 0,
      group: "Admin",
    },
    {
      href: "/subcontractor/calendar",
      label: "Calendar",
      icon: Calendar,
      badge: 0,
      group: "Admin",
    },
    {
      href: "/subcontractor/my-bids",
      label: "My Bids",
      icon: ClipboardList,
      badge: 0,
      group: "Jobs",
    },
    {
      href: "/subcontractor/external-jobs",
      label: "External Jobs",
      icon: FolderKanban,
      badge: 0,
      group: "Jobs",
    },
    {
      href: "/subcontractor/company",
      label: "Company",
      icon: Building2,
      badge: 0,
    },
    {
      href: "/subcontractor/messages",
      label: "Messages",
      icon: MessageSquare,
      badge: unreadCount,
    },
    {
      href: "/subcontractor/reviews",
      label: "My Reviews",
      icon: Star,
      badge: 0,
    },
    
    { href: "/subcontractor/referrals", label: "Refer a Friend", icon: Gift, badge: 0 },
  ]

  const navItems = type === "builder" ? builderNavItems : subcontractorNavItems
  const Icon = type === "builder" ? Building2 : HardHat
  const portalLabel = type === "builder" ? "Builder Portal" : "Subcontractor Portal"

  // If no type provided, render nothing (for other uses)
  if (!type) {
    return null
  }

  const userData = profile
    ? {
        name: profile.full_name || "User",
        email: profile.email || "",
        avatar: profile.avatar_url || "",
      }
    : {
        name: "User",
        email: "",
        avatar: "",
      }

  return (
    <Sidebar  collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu className="">
          <SidebarMenuItem >
            <SidebarMenuButton size="lg" asChild>
              <Link href="/" >
                <div className="  text-sidebar-primary-foreground flex aspect-square  items-center justify-center rounded-lg">
                  <LogoIcon className="w-full h-full" size={52} />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight ">
                  <span className="truncate font-medium">BuildMatch</span>
                  <span className="truncate text-xs">{portalLabel}</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavItems items={navItems} />
        {hasDualAccess && (
          <SidebarGroup>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link href={otherPortalPath}>
                    {type === "builder" ? (
                      <HardHat className="size-4" />
                    ) : (
                      <Building2 className="size-4" />
                    )}
                    <span>{otherPortalLabel}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>
        )}
      </SidebarContent>
      <SidebarFooter>
        <NavUser 
          user={userData}
          onSignOut={handleSignOut}
          profileHref={type === "builder" ? "/builder/profile" : "/subcontractor/profile"}
          subscriptionHref={type === "builder" ? "/builder/premium" : "/subcontractor/premium"}
        />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
