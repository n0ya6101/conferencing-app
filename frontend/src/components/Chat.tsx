'use client';

import { useState, useEffect, useRef } from 'react';
import { useRoom } from '@/context/RoomContext';
import { ChatMessage } from '@/types';

interface ChatProps {
  socket: WebSocket | null;
  sendMessage: (message: any) => void;
}

export default function Chat({ socket, sendMessage }: ChatProps) {
  const { state } = useRoom();
  const [message, setMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [state.messages]);

  const handleSend = () => {
    if (!message.trim() || !state.currentUser) return;

    const newMessage: ChatMessage = {
      id: crypto.randomUUID(),
      userId: state.currentUser.id,
      userName: state.currentUser.name,
      message: message.trim(),
      timestamp: Date.now(),
    };

    // Send via WebSocket
    sendMessage({
      type: 'chat-message',
      data: newMessage
    });

    setMessage('');
  };

  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  return (
    <div className="h-full flex flex-col">
      {/* Chat Header */}
      <div className="p-4 border-b border-gray-700">
        <h3 className="text-lg font-semibold text-white">Chat</h3>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {state.messages.length === 0 ? (
          <div className="text-center text-gray-400 py-8">
            <p>No messages yet</p>
            <p className="text-sm mt-2">Start a conversation!</p>
          </div>
        ) : (
          state.messages.map((msg) => (
            <div key={msg.id} className="bg-gray-700 rounded-lg p-3">
              <div className="flex items-center justify-between mb-1">
                <span className="font-medium text-white text-sm">
                  {msg.userName}
                </span>
                <span className="text-gray-400 text-xs">
                  {formatTime(msg.timestamp)}
                </span>
              </div>
              <p className="text-gray-200 text-sm">{msg.message}</p>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input */}
      <div className="p-4 border-t border-gray-700">
        <div className="flex space-x-2">
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Type a message..."
            className="flex-1 bg-gray-700 text-white placeholder-gray-400 px-3 py-2 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
          />
          <button
            onClick={handleSend}
            disabled={!message.trim()}
            className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white px-4 py-2 rounded-lg transition-colors"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}