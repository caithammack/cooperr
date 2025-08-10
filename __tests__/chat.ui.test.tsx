import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import AgentChat from '../components/AgentChat';
import { useChatStore } from '../lib/chat-store';

// Mock the chat store
jest.mock('../lib/chat-store');

// Mock the auth context
jest.mock('../lib/auth-context', () => ({
  useAuth: () => ({
    session: { access_token: 'fake-token' },
  }),
}));

describe('AgentChat Component', () => {
  const mockSendMessage = jest.fn();

  beforeEach(() => {
    (useChatStore as jest.Mock).mockReturnValue({
      activeSessionId: 'session-1',
      messages: [],
      sendMessage: mockSendMessage,
      isLoading: false,
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('sends a message when the user clicks the send button', async () => {
    render(<AgentChat userId="user-1" />);
    
    const input = screen.getByPlaceholderText(/ask cooper/i);
    const sendButton = screen.getByRole('button', { name: /send/i });

    fireEvent.change(input, { target: { value: 'Hello, Cooper!' } });
    fireEvent.click(sendButton);

    expect(mockSendMessage).toHaveBeenCalledWith(
      'Hello, Cooper!',
      'session-1',
      expect.objectContaining({
        userId: 'user-1',
      })
    );
  });
});
