"use client"

import { Search, MoreHorizontal, Menu } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useState, useEffect } from "react"
import { usePathname } from "next/navigation"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { useSettingsStore } from "@/lib/settings-store"
import { useChatStore } from "@/lib/chat-store"
import { useUIStore } from "@/lib/ui-store"
import { useAuth } from "@/lib/auth-context"
import Image from "next/image"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { SettingsModal } from "./settings-modal"

function SidebarContent({ onLinkClick }: { onLinkClick?: () => void }) {
  const { name, email } = useSettingsStore()
  const { user, signOut } = useAuth()
  const { searchQuery, setSearchQuery } = useChatStore()
  const { openSettingsModal } = useUIStore()
  const pathname = usePathname()





  const handleSettingsClick = () => {
    openSettingsModal()
    onLinkClick?.()
  }

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
  }

  return (
    <div className="w-full flex flex-col h-full sidebar-texture bg-stone-100">
      {/* Header */}
      <div className="p-6 pb-2">
        <Link href="/" onClick={onLinkClick}>
          <h1
            className="text-4xl font-bold text-gray-800 mb-6 cursor-pointer"
            style={{ fontFamily: "Mr Dafoe, cursive" }}
          >
            Club Coop
          </h1>
        </Link>

        {/* Search Bar */}
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500 w-4 h-4" />
          <Input
            placeholder="Search conversation"
            className="pl-10 bg-white border-gray-400 text-gray-700 placeholder-gray-500"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Main Navigation */}
      <nav className="flex-1 px-3 py-2 space-y-2">
        <Link
          href="/app"
          onClick={onLinkClick}
          className={cn(
            "flex items-center w-full p-3 rounded-lg cursor-pointer hover:bg-stone-300",
            pathname === "/weekly-coop-report" || pathname === "/app" ? "bg-stone-300" : "",
          )}
        >
          <div className="flex items-center gap-3">
            <Image
              src="/images/briefcase-coopreport.png"
              alt="Weekly Report"
              width={28}
              height={28}
              className="flex-shrink-0"
            />
            <span className="text-gray-800 text-sm font-medium">Weekly Coop Report</span>
          </div>
        </Link>
      </nav>

      {/* Bottom Menu Items */}
      <div className="px-3 pt-4 pb-4 border-t border-stone-300 space-y-2">
        <a
          href="mailto:support@joinclubcoop.com"
          className={cn("flex items-center w-full p-3 rounded-lg cursor-pointer hover:bg-stone-300", "gap-3")}
        >
          <Image src="/images/phone-support.png" alt="Support" width={24} height={24} className="text-gray-600" />
          <span className="text-gray-800">Support</span>
        </a>
        <button
          onClick={handleSettingsClick}
          className={cn("flex items-center w-full p-3 rounded-lg cursor-pointer hover:bg-stone-300", "gap-3 text-left")}
        >
          <Image src="/images/user-settings.png" alt="Settings" width={24} height={24} />
          <span className="text-gray-800">Settings</span>
        </button>
      </div>

      {/* User Profile */}
      <div className="border-t border-stone-300 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Image 
              src="/images/user-profile.png" 
              alt="User Profile" 
              width={32} 
              height={32} 
              className="rounded-full" 
            />
            <div>
              <div className="text-sm font-medium text-gray-800">
                {user ? user.email : name}
              </div>
              <div className="text-xs text-gray-600">
                {user ? 'Authenticated' : email}
              </div>
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="w-6 h-6">
                <MoreHorizontal className="w-4 h-4 text-gray-600" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handleSettingsClick}>
                Settings
              </DropdownMenuItem>
              {user && (
                <DropdownMenuItem onClick={signOut} className="text-red-600">
                  Logout
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  )
}

export function Sidebar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const pathname = usePathname()

  useEffect(() => {
    setIsMobileMenuOpen(false)
  }, [pathname])

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:block w-[320px] border-r border-stone-300">
        <SidebarContent />
      </aside>

      {/* Mobile Toggle */}
      <div className="p-2 md:hidden fixed top-2 left-2 z-50">
        <Button
          variant="ghost"
          size="icon"
          className="bg-white/80 backdrop-blur-sm border border-gray-200 shadow-sm"
          onClick={() => setIsMobileMenuOpen(true)}
        >
          <Menu className="w-5 h-5" />
        </Button>
      </div>

      {/* Mobile Sidebar (Overlay) */}
      {isMobileMenuOpen && (
        <>
          <div className="fixed inset-0 bg-black/50 z-40 md:hidden" onClick={() => setIsMobileMenuOpen(false)} />
          <div className="fixed top-0 left-0 h-full w-[320px] bg-white z-50 shadow-lg md:hidden">
            <SidebarContent onLinkClick={() => setIsMobileMenuOpen(false)} />
          </div>
        </>
      )}

             {/* Settings Modal */}
       <SettingsModal />
    </>
  )
}
