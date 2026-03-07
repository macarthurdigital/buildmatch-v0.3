"use client"

import { type LucideIcon } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Badge,
} from "@/components/ui/badge"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

interface NavItem {
  href: string
  label: string
  icon: LucideIcon
  badge?: number
  group?: string
}

interface NavItemsProps {
  items: NavItem[]
  groupLabel?: string
}

export function NavItems({ items, groupLabel }: NavItemsProps) {
  const pathname = usePathname()
  const { setOpenMobile } = useSidebar()
  
  // Group items by group property if present
  const groupedItems = items.reduce((acc, item) => {
    const group = item.group || "default"
    if (!acc[group]) {
      acc[group] = []
    }
    acc[group].push(item)
    return acc
  }, {} as Record<string, NavItem[]>)

  const groups = Object.entries(groupedItems)

  return (
    <>
      {groups.map(([group, groupItems]) => (
        <SidebarGroup key={group}>
          {group !== "default" && (
            <SidebarGroupLabel>{group}</SidebarGroupLabel>
          )}
          <SidebarMenu>
            {groupItems.map((item) => {
              const ItemIcon = item.icon
              const isActive = pathname === item.href || pathname.startsWith(item.href + "/")
              
              return (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton asChild isActive={isActive}>
                    <Link href={item.href as any} prefetch={false} onClick={() => setOpenMobile(false)}>
                      <ItemIcon />
                      <span>{item.label}</span>
                      {item.badge !== undefined && item.badge > 0 && (
                        <Badge
                          variant="destructive"
                          className="ml-auto flex h-5 min-w-5 items-center justify-center p-0 text-xs"
                        >
                          {item.badge > 99 ? "99+" : item.badge}
                        </Badge>
                      )}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )
            })}
          </SidebarMenu>
        </SidebarGroup>
      ))}
    </>
  )
}
