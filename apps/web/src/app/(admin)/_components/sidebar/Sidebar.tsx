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
interface SidebarProps {
  children: React.ReactNode
  type?: "builder" | "subcontractor"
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
    <SidebarProvider>
      <AppSidebar variant="sidebar" type={type} />
      <SidebarInset className="">
        <header className="bg-emerald-600 flex h-16 shrink-0 items-center gap-2 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12 text-white">
          <div className="flex min-w-0 flex-1 items-center gap-1 px-3 sm:gap-2 sm:px-4 " >
            <SidebarTrigger className="-ml-1 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0" />
            <Separator
              orientation="vertical"
              className="mr-2 hidden sm:block data-[orientation=vertical]:h-4"
            />
            {breadcrumbItems.length > 0 && (
              <Breadcrumb className="min-w-0 flex-1 md:visible hidden text-white">
                <BreadcrumbList className="min-w-0">
                  {breadcrumbItems.map((item, index) => (
                    <div key={index} className="flex min-w-0 items-center gap-2">
                      {index > 0 && <BreadcrumbSeparator className="hidden md:block" />}
                      <BreadcrumbItem className={cn(index === 0 ? "hidden md:block" : "", "min-w-0")}>
                        {item.href ? (
                          <BreadcrumbLink href={item.href} className="truncate">
                            {item.label}
                          </BreadcrumbLink>
                        ) : (
                          <BreadcrumbPage className="truncate">{item.label}</BreadcrumbPage>
                        )}
                      </BreadcrumbItem>
                    </div>
                  ))}
                </BreadcrumbList>
              </Breadcrumb>
            )}
            <div className="ml-auto flex shrink-0 items-center gap-1">
              {isAdmin && (
                <Button variant="ghost" size="icon" asChild title="Admin" className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0">
                  <Link href="/admin">
                    <ShieldCheck className="h-5 w-5" />
                  </Link>
                </Button>
              )}
              <ModeToggle />
              <NotificationBell />
            </div>
          </div>
        </header>
        <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-4 pt-6 sm:pt-8 h-[calc(100vh-8rem)] ">
          <div className="mx-auto w-full min-w-0 max-w-6xl overflow-y-auto">
            {children}
          </div>
        </div>
      </SidebarInset>
      <SupportChatWidget />
    </SidebarProvider>
  )
}
