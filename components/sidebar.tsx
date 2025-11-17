"use client"

import * as React from "react"
import { usePathname, useRouter } from "next/navigation"
import Image from "next/image"
import {
  BarChart3,
  Users,
  MessageSquare,
  ChevronRight,
  Plus,
  CheckSquare,
  Bot,
  Settings as SettingsIcon,
  Sprout,
} from "lucide-react"
import { useState, useMemo, useEffect } from "react"
import { loadSettingsFromAPI, type Settings } from "@/lib/settings"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/shadcn/collapsible"
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarRail,
  SidebarGroup,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
} from "@/components/shadcn/sidebar"

const getMenuItems = (weeks: Array<{ label: string; page: string }>) => [
  { 
    icon: BarChart3, 
    label: "Overview", 
    page: "/overview",
  },
  { 
    icon: Users, 
    label: "Creators", 
    page: "/creators",
    subItems: weeks
  },
  { 
    icon: MessageSquare, 
    label: "Messages", 
    page: "/messages",
  },
  { 
    icon: CheckSquare, 
    label: "Tasks", 
    page: "/tasks",
    disabled: true,
  },
  { 
    icon: Bot, 
    label: "MCP", 
    page: "/mcp",
  },
  { 
    icon: Sprout, 
    label: "Comments", 
    page: "/comments",
    disabled: true,
  },
  { 
    icon: SettingsIcon, 
    label: "Settings", 
    page: "/settings",
    disabled: true,
  },
]

function NavCustom() {
  const pathname = usePathname()
  const router = useRouter()
  const [weeks, setWeeks] = useState<Array<{ label: string; page: string }>>([
    { label: "November", page: "/creators" },
  ])

  const menuItems = useMemo(() => getMenuItems(weeks), [weeks])

  const handleNavigation = (page: string) => {
    if (pathname !== page && page !== "#") {
      router.push(page)
    }
  }

  const handleSubItemClick = (page: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (page !== "#") {
      handleNavigation(page)
    }
  }

  return (
    <SidebarGroup>
      <SidebarMenu>
        {menuItems.map((item) => {
          const Icon = item.icon
          const isActive = pathname === item.page || 
            item.subItems?.some(sub => pathname === sub.page)
          const hasSubItems = item.subItems && item.subItems.length > 0

          if (!hasSubItems) {
            return (
              <SidebarMenuItem key={item.label}>
                <SidebarMenuButton
                  onClick={item.disabled ? undefined : () => handleNavigation(item.page)}
                  isActive={isActive}
                  tooltip={item.label}
                  disabled={item.disabled}
                >
                  <Icon />
                  <span>{item.label}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )
          }

          return (
            <Collapsible
              key={item.label}
              asChild
              defaultOpen={isActive}
              className="group/collapsible"
            >
              <SidebarMenuItem>
                <CollapsibleTrigger asChild>
                  <SidebarMenuButton tooltip={item.label} isActive={isActive}>
                    <Icon />
                    <span>{item.label}</span>
                    <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                  </SidebarMenuButton>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <SidebarMenuSub>
                    {item.subItems.map((subItem: { label: string; page: string; isNewPage?: boolean }) => {
                      const isNewPage = subItem.isNewPage
                      const isSubActive = !isNewPage && pathname === subItem.page

                      return (
                        <SidebarMenuSubItem key={subItem.label}>
                          <SidebarMenuSubButton
                            onClick={(e) => {
                              if (isNewPage) {
                                e.stopPropagation()
                                const weekNumber = weeks.length + 1
                                setWeeks([...weeks, { label: `Week ${weekNumber}`, page: `/creators/week-${weekNumber}` }])
                              } else {
                                handleSubItemClick(subItem.page, e)
                              }
                            }}
                            isActive={isSubActive}
                          >
                            {isNewPage && <Plus className="h-3 w-3 flex-shrink-0" />}
                            <span>{subItem.label}</span>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      )
                    })}
                  </SidebarMenuSub>
                </CollapsibleContent>
              </SidebarMenuItem>
            </Collapsible>
          )
        })}
      </SidebarMenu>
    </SidebarGroup>
  )
}

function TeamSwitcher({
  team,
}: {
  team: {
    name: string
    plan: string
  }
}) {
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const loadedSettings = await loadSettingsFromAPI();
        setSettings(loadedSettings);
      } catch (error) {
        console.error('Failed to load settings for sidebar:', error);
      }
    };
    loadSettings();
  }, []);

  const projectName = settings?.project_name || team.name;
  const profilePictureUrl = settings?.profile_picture_url || '/assets/images/logo.png';

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton size="lg" className="cursor-default">
          <div className="flex aspect-square size-8 items-center justify-center rounded-lg overflow-hidden">
            <Image
              src={profilePictureUrl}
              alt={projectName}
              width={32}
              height={32}
              className="w-full h-full object-cover"
              unoptimized={profilePictureUrl.startsWith('data:')}
            />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">
              {projectName}
                </span>
            <span className="truncate text-xs">{team.plan}</span>
              </div>
            </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

const sidebarData = {
  team: {
    name: "Kalshi UGC",
    plan: "Dashboard",
    },
}

const AppSidebar = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<typeof Sidebar>
>(({ ...props }, ref) => {
  return (
    <Sidebar collapsible="icon" variant="inset" ref={ref} {...props}>
      <SidebarHeader>
        <TeamSwitcher team={sidebarData.team} />
      </SidebarHeader>
      <SidebarContent>
        <NavCustom />
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  )
})
AppSidebar.displayName = "AppSidebar"

const SidebarWrapper = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div"> & {
    children?: React.ReactNode
  }
>(({ children, ...props }, ref) => {
  return (
    <SidebarProvider>
      <AppSidebar ref={ref} {...props} />
      {children}
    </SidebarProvider>
  )
})
SidebarWrapper.displayName = "SidebarWrapper"

export default SidebarWrapper
