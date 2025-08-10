import { create } from "zustand"
import { persist } from "zustand/middleware"
import { supabase } from "./supabaseClient"

export interface ChatMessage {
  id: string
  text: string
  sender: "user" | "ai"
  timestamp: number
}

export interface ChatSession {
  id: string
  title: string
  type: "report" | "conversation"
  messages: ChatMessage[]
  createdAt: number
  updatedAt: number
  reportDate?: string
  isActive: boolean
}

interface ChatState {
  sessions: ChatSession[]
  activeSessionId: string | null
  searchQuery: string
  isLoading: boolean;
  
  // Session management
  createNewSession: (title: string, type: "report" | "conversation", reportDate?: string) => string
  setActiveSession: (sessionId: string) => void
  deleteSession: (sessionId: string) => void
  renameSession: (sessionId: string, newTitle: string) => void
  
  // Message management
  addMessage: (text: string, sender: "user" | "ai", sessionId?: string) => void
  sendMessage: (message: string, sessionId: string, context?: any) => Promise<void>;
  clearMessages: (sessionId?: string) => void
  
  // Report management
  clearAllSessions: () => void
  generateWeeklyReport: (reportDate: string, userPreferences: any, userId?: string) => Promise<string>
  
  // Search
  setSearchQuery: (query: string) => void
  getFilteredMessages: (sessionId?: string) => ChatMessage[]
  
  // Utility
  getActiveSession: () => ChatSession | null
  getSessionById: (sessionId: string) => ChatSession | null
}

const generateReportId = (reportDate: string) => {
  const timestamp = Date.now()
  const randomSuffix = Math.random().toString(36).substr(2, 9)
  return `weekly-report-${reportDate}-${timestamp}-${randomSuffix}`
}

const formatReportTitle = (reportDate: string) => {
  const date = new Date(reportDate)
  const month = (date.getMonth() + 1).toString().padStart(2, '0')
  const day = date.getDate().toString().padStart(2, '0')
  return `Weekly Coop Report ${month}/${day}`
}



export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      sessions: [],
      activeSessionId: null,
      searchQuery: "",
      isLoading: false,

      createNewSession: (title: string, type: "report" | "conversation", reportDate?: string) => {
        const sessionId = type === "report" ? generateReportId(reportDate!) : `chat-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
        const displayTitle = type === "report" && reportDate ? formatReportTitle(reportDate) : title
        const newSession: ChatSession = {
          id: sessionId,
          title: displayTitle,
          type,
          messages: [],
          createdAt: Date.now(),
          updatedAt: Date.now(),
          reportDate,
          isActive: true,
        }
        
        set((state) => ({
          sessions: [...state.sessions, newSession],
          activeSessionId: sessionId,
        }))
        
        return sessionId
      },

      setActiveSession: (sessionId: string) => {
        set((state) => ({
          activeSessionId: sessionId,
          sessions: state.sessions.map(session => ({
            ...session,
            isActive: session.id === sessionId
          }))
        }))
      },

      deleteSession: (sessionId: string) => {
        set((state) => {
          const newSessions = state.sessions.filter(s => s.id !== sessionId)
          const newActiveSessionId = state.activeSessionId === sessionId 
            ? (newSessions.length > 0 ? newSessions[0].id : null)
            : state.activeSessionId
            
          return {
            sessions: newSessions,
            activeSessionId: newActiveSessionId
          }
        })
      },

      renameSession: (sessionId: string, newTitle: string) => {
        set((state) => ({
          sessions: state.sessions.map(session => 
            session.id === sessionId 
              ? { ...session, title: newTitle, updatedAt: Date.now() }
              : session
          )
        }))
      },

      addMessage: (text: string, sender: "user" | "ai", sessionId?: string) => {
        const targetSessionId = sessionId || get().activeSessionId
        if (!targetSessionId) return

        const newMessage: ChatMessage = {
          id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
          text,
          sender,
          timestamp: Date.now(),
        }

        set((state) => ({
          sessions: state.sessions.map(session => 
            session.id === targetSessionId
              ? { 
                  ...session, 
                  messages: [...session.messages, newMessage],
                  updatedAt: Date.now()
                }
              : session
          )
        }))
      },

      sendMessage: async (message: string, sessionId: string, context?: any) => {
        const targetSessionId = sessionId || get().activeSessionId
        if (!targetSessionId) return;

        // 1. Optimistically add user message
        get().addMessage(message, "user", targetSessionId);
        
        // 2. Set loading state
        set({ isLoading: true });

        try {
            // 3. Call the API
            const headers: Record<string, string> = { 'Content-Type': 'application/json' };
            if (context?.sessionToken) {
                headers['Authorization'] = `Bearer ${context.sessionToken}`;
            }

            const res = await fetch('/api/agent', {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    message: message,
                    userId: context?.userId,
                    userInfo: context?.userInfo,
                }),
            });

            if (!res.ok) {
                throw new Error(`API error: ${res.statusText}`);
            }

            const data = await res.json();

            // 4. Add AI response
            get().addMessage(data.reply, "ai", targetSessionId);

        } catch (error) {
            console.error("Failed to send message:", error);
            // 5. Handle errors
            get().addMessage("Sorry, I'm having trouble connecting. Please try again.", "ai", targetSessionId);
        } finally {
            // 6. Clear loading state
            set({ isLoading: false });
        }
    },

      clearMessages: (sessionId?: string) => {
        const targetSessionId = sessionId || get().activeSessionId
        if (!targetSessionId) return

        set((state) => ({
          sessions: state.sessions.map(session => 
            session.id === targetSessionId
              ? { ...session, messages: [], updatedAt: Date.now() }
              : session
          )
        }))
      },



      // Function to clear all sessions and force fresh start
      clearAllSessions: () => {
        set({
          sessions: [],
          activeSessionId: null,
          searchQuery: ""
        })
      },

      generateWeeklyReport: async (reportDate: string, userPreferences: any, userId?: string) => {
        try {
          if (process.env.NODE_ENV === 'development') {
            console.log('🚀 Calling generate-weekly-report API with:', { reportDate, userId: !!userId });
          }
          
          // Call the generate weekly report API
          const { data: { session } } = await supabase.auth.getSession()
          const authHeaders: Record<string, string> = { 'Content-Type': 'application/json' }
          if (session?.access_token) {
            authHeaders['authorization'] = `Bearer ${session.access_token}`
          }

          const response = await fetch('/api/generate-weekly-report', {
            method: 'POST',
            headers: authHeaders,
            body: JSON.stringify({
              reportDate,
              userId,
              userPreferences,
            }),
          })

          if (process.env.NODE_ENV === 'development') {
            console.log('📡 API Response status:', response.status);
          }

          if (!response.ok) {
            const errorText = await response.text();
            if (process.env.NODE_ENV === 'development') {
              console.error('❌ API Error response:', errorText);
            }
            throw new Error(`Failed to generate report: ${response.status} ${response.statusText}`);
          }

          const responseText = await response.text();
          
          let data;
          try {
            data = JSON.parse(responseText);
          } catch (parseError) {
            console.error('❌ JSON parse error:', parseError);
            if (process.env.NODE_ENV === 'development') {
              console.error('❌ Response text that failed to parse:', responseText);
            }
            throw new Error('Invalid JSON response from server');
          }
          
          // Create new report session
          const sessionId = get().createNewSession(
            `Weekly Coop Report (${reportDate})`,
            "report",
            reportDate
          )

          // Add the generated report as the first message
          const reportMessage: ChatMessage = {
            id: "generated-report",
            text: data.report,
            sender: "ai",
            timestamp: Date.now(),
          }

          set((state) => ({
            sessions: state.sessions.map(session => 
              session.id === sessionId
                ? { ...session, messages: [reportMessage] }
                : session
            )
          }))

          return sessionId
        } catch (error) {
          console.error('Error generating weekly report:', error)
          throw error
        }
      },

      setSearchQuery: (query) => set({ searchQuery: query }),

      getFilteredMessages: (sessionId?: string) => {
        const { sessions, searchQuery, activeSessionId } = get()
        const targetSessionId = sessionId || activeSessionId
        
        if (!targetSessionId) return []
        
        const session = sessions.find(s => s.id === targetSessionId)
        if (!session) return []

        if (!searchQuery.trim()) {
          return session.messages
        }
        
        return session.messages.filter((message) => 
          message.text.toLowerCase().includes(searchQuery.toLowerCase())
        )
      },

      getActiveSession: () => {
        const { sessions, activeSessionId } = get()
        return sessions.find(s => s.id === activeSessionId) || null
      },

      getSessionById: (sessionId: string) => {
        const { sessions } = get()
        return sessions.find(s => s.id === sessionId) || null
      },
    }),
    {
      name: "club-coop-chat-history",
      partialize: (state) => ({ 
        sessions: state.sessions,
        activeSessionId: state.activeSessionId
      }),
    },
  ),
)
