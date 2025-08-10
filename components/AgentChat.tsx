'use client';
import { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/lib/auth-context';
import { useChatStore } from '@/lib/chat-store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Send, Loader2 } from 'lucide-react';

interface AgentChatProps {
  userId?: string;
  userInfo?: any;
}

export default function AgentChat({ userId, userInfo }: AgentChatProps) {
  const [input, setInput] = useState('');
  const { session } = useAuth();
  const { activeSessionId, sessions, sendMessage, isLoading, createNewSession, setActiveSession } = useChatStore();

  const messages = useChatStore(state => 
    state.sessions.find(s => s.id === state.activeSessionId)?.messages || []
  );
  
  const chatContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = async () => {
    if (!input.trim()) return;
    // Ensure a conversation session is active
    let target = sessions.find(s => s.id === activeSessionId) || null;
    if (!target || target.type !== 'conversation') {
      const existing = sessions.find(s => s.type === 'conversation');
      const sessionId = existing ? existing.id : createNewSession('Chat with Cooper', 'conversation');
      setActiveSession(sessionId);
      await sendMessage(input, sessionId, { userId, userInfo, sessionToken: session?.access_token });
    } else {
      await sendMessage(input, target.id, { userId, userInfo, sessionToken: session?.access_token });
    }
    setInput('');
  };

  useEffect(() => {
    // Ensure a conversation session exists and is active for chat widget
    const active = sessions.find(s => s.id === activeSessionId) || null;
    const hasConversation = sessions.some(s => s.type === 'conversation');
    if (!active || active.type !== 'conversation') {
      if (hasConversation) {
        const firstConv = sessions.find(s => s.type === 'conversation');
        if (firstConv) setActiveSession(firstConv.id);
      } else {
        const newId = createNewSession('Chat with Cooper', 'conversation');
        setActiveSession(newId);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Card className="max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
            <span className="text-white font-bold text-sm">C</span>
          </div>
          Cooper - Your Grocery Concierge
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div ref={chatContainerRef} className="h-96 overflow-y-auto border rounded-lg p-4 bg-gray-50">
          {messages.length === 0 ? (
            <div className="text-center text-gray-500 py-8">
              <p className="text-lg font-medium mb-2">Welcome to Club Coop!</p>
              <p className="text-sm">Ask me about deals, stores, or anything grocery-related. I'm here to help you save money and time.</p>
            </div>
          ) : (
            messages.map((m, i) => (
              <div key={i} className={`mb-4 ${m.sender === 'ai' ? 'flex items-start gap-3' : 'flex items-start gap-3 justify-end'}`}>
                {m.sender === 'ai' && (
                  <div className="w-6 h-6 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-white font-bold text-xs">C</span>
                  </div>
                )}
                <div className={`max-w-[80%] p-3 rounded-lg ${
                  m.sender === 'ai' 
                    ? 'bg-white border border-gray-200' 
                    : 'bg-blue-500 text-white'
                }`}>
                  <div className="whitespace-pre-wrap">{m.text}</div>
                </div>
                {m.sender === 'user' && (
                  <div className="w-6 h-6 bg-gray-300 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-gray-600 font-bold text-xs">U</span>
                  </div>
                )}
              </div>
            ))
          )}
          {isLoading && (
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-white font-bold text-xs">C</span>
              </div>
              <div className="bg-white border border-gray-200 p-3 rounded-lg">
                <Loader2 className="w-4 h-4 animate-spin" />
              </div>
            </div>
          )}
        </div>
        
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) handleSendMessage(); }}
            placeholder="Ask Cooper about deals, stores, or anything grocery-related..."
            disabled={isLoading}
            className="flex-1"
          />
          <Button 
            onClick={handleSendMessage} 
            disabled={isLoading || !input.trim()} 
            size="icon"
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
