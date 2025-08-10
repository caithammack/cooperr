"use client"

import type React from "react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { useState, useRef, useEffect } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import Image from "next/image"
import { useChatStore } from "@/lib/chat-store"
import { useSettingsStore } from "@/lib/settings-store"
import { useAuth } from "@/lib/auth-context"

const HighlightedText = ({ text, highlight }: { text: string; highlight: string }) => {
  if (!highlight.trim()) {
    return <>{text}</>
  }
  const regex = new RegExp(`(${highlight})`, "gi")
  const parts = text.split(regex)
  return (
    <>
      {parts.map((part, i) =>
        regex.test(part) ? (
          <mark key={i} className="bg-yellow-300 text-black px-0.5 rounded-sm">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  )
}

export default function WeeklyCoopReportPage() {
  const [inputValue, setInputValue] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [isGeneratingReport, setIsGeneratingReport] = useState(false)
  const chatContainerRef = useRef<HTMLDivElement>(null)
  const firstResultRef = useRef<HTMLDivElement>(null)
  const searchParams = useSearchParams()
  const [isClient, setIsClient] = useState(false)

  const { addMessage, searchQuery, getFilteredMessages, generateWeeklyReport, createNewSession, getActiveSession, setActiveSession } = useChatStore()
  const { name, email, zipCode, preferred_merchants, watchList, loadSettings } = useSettingsStore()
  const { user, session, loading: authLoading } = useAuth()
  const [noReportFound, setNoReportFound] = useState(false)
  const router = useRouter()



  useEffect(() => {
    setIsClient(true)
  }, [])

  // Hydrate settings from server on mount when authenticated
  useEffect(() => {
    if (!isClient || authLoading) return
    loadSettings()
  }, [isClient, authLoading, loadSettings])

  // Guard: Only allow access when the current week's report is ready
  useEffect(() => {
    const verifyStatus = async () => {
      if (!isClient || authLoading || !session) return
      try {
        const res = await fetch('/api/reports/status', { headers: { authorization: `Bearer ${session.access_token}` } })
        if (res.ok) {
          const data = await res.json()
          if (data.status !== 'ready') {
            router.replace('/app')
          }
        }
      } catch (_) {
        // On error, be safe and go back to /app
        router.replace('/app')
      }
    }
    verifyStatus()
  }, [isClient, authLoading, session])

  // Load the latest ready report without regenerating
  useEffect(() => {
    if (!isClient || authLoading) return
    const loadCurrent = async () => {
      try {
        if (!user || !session) return
        const res = await fetch('/api/reports/current', { headers: { 'authorization': `Bearer ${session.access_token}` } })
        if (res.ok) {
          const data = await res.json()
          if (data.report) {
            const sessionId = useChatStore.getState().createNewSession(
              `Weekly Coop Report (${data.period_window})`,
              'report',
              new Date().toISOString().split('T')[0]
            )
            useChatStore.getState().addMessage(data.report, 'ai', sessionId)
            // Keep the active session pinned to the report session to avoid chat overwriting
            useChatStore.getState().setActiveSession(sessionId)
          } else {
            setNoReportFound(true)
          }
        }
      } catch (e) {
        console.error('Failed to load current report', e)
      }
    }
    loadCurrent()
  }, [isClient, user, session, authLoading])

  const generateReportWithSettings = async () => {
    setIsGeneratingReport(true)
    try {
      const reportDate = new Date().toISOString().split('T')[0]
      const userPreferences = {
        name,
        email,
        zipCode,
        preferred_merchants,
      }

      await generateWeeklyReport(reportDate, userPreferences)
    } catch (error) {
      console.error('Error generating report with settings:', error)
    } finally {
      setIsGeneratingReport(false)
    }
  }

  const generateRealWeeklyReport = async () => {
    if (!user) return

    setIsGeneratingReport(true)
    try {
      const reportDate = new Date().toISOString().split('T')[0]
      const userPreferences = {
        name,
        email,
        zipCode,
        preferred_merchants,
      }

      await generateWeeklyReport(reportDate, userPreferences, user.id)
    } catch (error) {
      console.error('Error generating report:', error)
    } finally {
      setIsGeneratingReport(false)
    }
  }

  const generateBasicReport = async () => {}

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight
    }
  }, [getFilteredMessages()])

  // Scroll to first search result when search query changes
  useEffect(() => {
    if (searchQuery.trim() && firstResultRef.current) {
      firstResultRef.current.scrollIntoView({ behavior: "smooth", block: "center" })
    }
  }, [searchQuery])

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (inputValue.trim() && !isLoading) {
      const userMessage = inputValue.trim()
      // Ensure there is an active conversation session
      let targetSession = getActiveSession()
      if (!targetSession || targetSession.type !== "conversation") {
        const newId = createNewSession("Chat with Cooper", "conversation")
        setActiveSession(newId)
        addMessage(userMessage, "user", newId)
      } else {
        setActiveSession(targetSession.id)
        addMessage(userMessage, "user", targetSession.id)
      }
      setInputValue("")
      setIsLoading(true)

      try {
        const authHeader: Record<string, string> = {}
        if (session?.access_token) {
          authHeader['authorization'] = `Bearer ${session.access_token}`
        }
        const response = await fetch("/api/agent/", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...authHeader,
          },
          body: JSON.stringify({
            message: userMessage,
            userId: user?.id, // Pass the user ID to get data from Supabase
            userInfo: {
              name,
              email,
              zipCode,
              preferred_merchants,
              favoriteItems: (watchList || []).map(w => w.name),
              watchList: (watchList || []).map(w => w.name),
            },
          }),
        })

        if (response.ok) {
          const data = await response.json()
          // Append AI reply to the same conversation session
          targetSession = getActiveSession()
          if (!targetSession || targetSession.type !== "conversation") {
            const newId = createNewSession("Chat with Cooper", "conversation")
            addMessage(data.reply, "ai", newId)
          } else {
            addMessage(data.reply, "ai", targetSession.id)
          }
        } else {
          const fallback = "I'm sorry, I'm having trouble processing your request right now. Please try again later."
          const sessionNow = getActiveSession()
          if (sessionNow && sessionNow.type === "conversation") {
            addMessage(fallback, "ai", sessionNow.id)
          }
        }
      } catch (error) {
        console.error("Error sending message:", error)
        const sessionNow = getActiveSession()
        if (sessionNow && sessionNow.type === "conversation") {
          addMessage("I'm sorry, I'm having trouble connecting right now. Please try again later.", "ai", sessionNow.id)
        }
      } finally {
        setIsLoading(false)
      }
    }
  }

  if (!isClient) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-stone-600 mx-auto mb-4"></div>
          <p className="text-stone-600">Loading...</p>
        </div>
      </div>
    )
  }

  const filteredMessages = getFilteredMessages()
  const reportMessage = filteredMessages.find((m) => m.id === "generated-report") || filteredMessages[0]
  
  if (isGeneratingReport) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-stone-600 mx-auto mb-4"></div>
          <p className="text-stone-600">Cooper is generating your weekly report...</p>
        </div>
      </div>
    )
  }

  const chatMessages = filteredMessages.filter((message) => (reportMessage ? message.id !== reportMessage.id : true))



  return (
    <div className="flex-1 flex flex-col h-full main-background-texture">

      
      <div ref={chatContainerRef} className="flex-1 overflow-y-auto px-4 md:px-12 py-6 pt-20 md:pt-6">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* New report CTA when none exists */}
          {!reportMessage && noReportFound && (
            <div className="max-w-[800px] w-full mx-auto bg-amber-50 border border-amber-200 text-amber-900 p-4 rounded mb-4">
              <div className="flex items-center justify-between gap-4">
                <p>No ready report yet. Generate a fresh report using your latest preferences.</p>
                <Button
                  onClick={async () => {
                    try {
                      if (!user || !session) return
                      setIsGeneratingReport(true)
                      const res = await fetch('/api/reports/generate', {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          'authorization': `Bearer ${session.access_token}`
                        },
                        body: JSON.stringify({ userPreferences: { name, email, zipCode, preferred_merchants } })
                      })
                      if (res.status === 202) {
                        // Show a non-blocking toast could be nice; keep minimal
                        setTimeout(() => window.location.reload(), 2000)
                      }
                    } finally {
                      setIsGeneratingReport(false)
                    }
                  }}
                >Generate new report</Button>
              </div>
            </div>
          )}

          {/* Search Results Info */}
          {searchQuery.trim() && (
            <div className="text-center py-4">
              <p className="text-sm text-gray-600">
                {filteredMessages.length === 0
                  ? `No results found for "${searchQuery}"`
                  : `Found ${filteredMessages.length} result${filteredMessages.length === 1 ? "" : "s"} for "${searchQuery}"`}
              </p>
            </div>
          )}

          {/* Centered Coop Report */}
          {reportMessage && (
            <div
              className="flex justify-center mt-8"
              ref={filteredMessages.indexOf(reportMessage) === 0 ? firstResultRef : null}
            >
              <div className="max-w-[800px] w-full report-card-texture rounded-lg p-4 md:p-8 shadow-sm">
                <div 
                  className="weekly-report-content"
                  dangerouslySetInnerHTML={{ __html: reportMessage.text }}
                />
              </div>
            </div>
          )}



          {/* Chat Messages (always below the report) */}
          {chatMessages.map((message, index) => (
            <div
              key={message.id}
              className={`w-full flex ${message.sender === "user" ? "justify-end" : "justify-start"}`}
              ref={index === 0 && !reportMessage ? firstResultRef : null}
            >
              <div
                className={`max-w-[600px] px-4 py-3 rounded-lg shadow-sm break-words ${
                  message.sender === "user" ? "text-white" : "bg-white/80 backdrop-blur-sm text-gray-800"
                }`}
                style={message.sender === "user" ? { backgroundColor: "#278A91" } : undefined}
              >
                <p className="text-sm whitespace-pre-wrap">
                  <HighlightedText text={message.text} highlight={searchQuery} />
                </p>
              </div>
            </div>
          ))}

          {/* Loading indicator */}
          {isLoading && (
            <div className="w-full flex justify-start">
              <div className="max-w-[600px] px-4 py-3 rounded-lg shadow-sm bg-white/80 backdrop-blur-sm text-gray-800">
                <p className="text-sm text-gray-600">Cooper is typing...</p>
              </div>
            </div>
          )}

          {/* No Results Message */}
          {searchQuery.trim() && filteredMessages.length === 0 && (
            <div className="text-center py-8">
              <p className="text-gray-500">No messages found containing "{searchQuery}"</p>
              <p className="text-sm text-gray-400 mt-2">Try searching for different terms</p>
            </div>
          )}
        </div>
      </div>

      {/* Fixed Bottom Input */}
      <div className="px-4 md:px-12 py-6">
        <div className="max-w-4xl mx-auto">
          <form onSubmit={handleSendMessage}>
            <div className="relative w-full h-14 rounded-lg shadow-sm border border-gray-200/50 bg-white/80 backdrop-blur-sm focus-within:border-gray-300">
              <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Ask Cooper anything"
                className="w-full h-full pl-6 pr-16 py-4 text-gray-700 placeholder-gray-400 bg-transparent border-none focus:ring-0 focus:outline-none text-base rounded-lg"
                disabled={isLoading}
              />
              <Button
                type="submit"
                size="icon"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg flex items-center justify-center bg-white border border-gray-300 hover:bg-gray-50"
                disabled={isLoading || !inputValue.trim()}
              >
                <Image src="/images/sendmessage.png" alt="Send Message" width={24} height={24} />
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
