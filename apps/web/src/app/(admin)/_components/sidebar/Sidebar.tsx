"use client"

import { AppSidebar } from "./app-sidebar"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar"
import NotificationBell from "@/components/portal/NotificationBell"
import { SupportChatWidget } from "@/components/support/SupportChatWidget"
import { usePathname } from "next/navigation"
import { ModeToggle } from "@/components/ModeToggle"
import { useAuth } from "@/hooks/useAuth"
import { Button } from "@/components/ui/button"
import { ShieldCheck } from "lucide-react"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { PortalHeader } from "@/app/(admin)/_components/DashboardHeader"

interface SidebarProps {
  children: React.ReactNode
  type?: "builder" | "subcontractor"
}

/** Renders the portal header above the sidebar; must be inside SidebarProvider to use sidebar mobile state. */
function PortalHeaderRow({ type }: { type: "builder" | "subcontractor" }) {
  const { profile, signOut, isAdmin } = useAuth()
  const { openMobile, setOpenMobile } = useSidebar()
  const homeHref = type === "builder" ? "/builder/dashboard" : "/subcontractor/dashboard"

  return (
    <PortalHeader
      portalType={type}
      userName={profile?.full_name ?? undefined}
      onSignOut={signOut}
      homeHref={homeHref}
      mobileMenuOpen={openMobile}
      onMobileMenuToggle={() => setOpenMobile(!openMobile)}
      rightSlot={
        <>
          {isAdmin && (
            <Button variant="ghost" size="icon" asChild title="Admin" className="min-h-9 min-w-9">
              <Link href="/admin">
                <ShieldCheck className="h-5 w-5" />
              </Link>
            </Button>
          )}
          <ModeToggle />
          <NotificationBell />
        </>
      }
    />
  )
}

export default function Sidebar({ children, type }: SidebarProps) {
  const pathname = usePathname()
  const { isAdmin } = useAuth()
  
  // Generate breadcrumb from pathname
  const getBreadcrumbItems = () => {
    if (!type) return []
    
    const roleLabel = type === "builder" ? "Builder" : "Subcontractor"
    const segments = pathname.split("/").filter(Boolean)
    
    // Remove the role segment (builder/subcontractor) from segments
    const roleIndex = segments.findIndex(s => s === type || s === "builder" || s === "subcontractor")
    const pageSegments = roleIndex >= 0 ? segments.slice(roleIndex + 1) : segments
    
    const items = [
      { label: roleLabel, href: `/${type}/dashboard` }
    ]
    
    if (pageSegments.length > 0) {
      const lastSegment = pageSegments[pageSegments.length - 1]
      // Capitalize and format segment (e.g., "my-jobs" -> "My Jobs")
      const formatted = lastSegment
        .split("-")
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ")
      items.push({ label: formatted, href: `/${type}/${lastSegment}` })
    }
    
    return items
  }
  
  const breadcrumbItems = getBreadcrumbItems()

  return (
    <SidebarProvider className="flex-col">
      {type && <PortalHeaderRow type={type} />}
      <div className="flex min-h-0 flex-1 w-full">
        <AppSidebar variant="sidebar" type={type} />
        <SidebarInset className="">
          
          <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto bg-sidebar p-4 pt-6 sm:pt-8 h-[calc(100vh-9rem)] ">
            <div className="mx-auto w-full min-w-0 max-w-6xl overflow-y-auto ">
              {children}
            </div>
          </div>
        </SidebarInset>
      </div>
      <SupportChatWidget />
    </SidebarProvider>
  )
}
