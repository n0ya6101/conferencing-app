'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useRoom } from '@/context/RoomContext';
import { useWebRTC } from '@/hooks/useWebRTC';
import { useWebSocket } from '@/hooks/useWebSocket';
import VideoGrid from './VideoGrid';
import Chat from './Chat';
import Whiteboard from './WhiteBoard'; 
import Controls from './Controls';
import BandwidthMonitor from './BandwidthMonitor';
import { User, SignalingMessage, DrawData } from '@/types';

export default function VideoRoom() {
  const { state, dispatch } = useRoom();
  const [showChat, setShowChat] = useState(false);
  const [userInfo, setUserInfo] = useState<{ name: string; role: 'student' | 'teacher' } | null>(null);
  const [drawingData, setDrawingData] = useState<DrawData[]>([]);

  const handleSignalRef = useRef<(message: SignalingMessage) => void>(() => {});
  
  const handleDraw = (data: DrawData) => {
    setDrawingData(prev => [...prev, data]);
  };

  const { socket, sendMessage } = useWebSocket(state.roomId, userInfo, (message) => {
    if (message.type === 'whiteboard-draw') {
        handleDraw(message.data);
    } else if (handleSignalRef.current) {
        handleSignalRef.current(message);
    }
  });

  const webrtc = useWebRTC(socket);

  useEffect(() => {
    handleSignalRef.current = webrtc.handleSignal;
  }, [webrtc.handleSignal]);
  
  useEffect(() => {
    const stored = sessionStorage.getItem('userInfo');
    if (stored) {
      const info = JSON.parse(stored);
      setUserInfo(info);
      if (!state.currentUser) {
        dispatch({ 
          type: 'SET_CURRENT_USER', 
          payload: { 
            id: 'temp-' + Date.now(), 
            name: info.name, 
            role: info.role, 
            isAudioMuted: false, 
            isVideoOn: true, 
            isScreenSharing: false, 
            isWhiteboardActive: false 
          } 
        });
      }
    }
  }, []);
  
  const sendDrawData = useCallback((data: DrawData) => {
    // Send via WebSocket
    sendMessage({
      type: 'whiteboard-draw',
      data,
    });
    
    // Also send via data channel for faster transmission
    webrtc.sendDataToAll({
      type: 'whiteboard-draw',
      data,
    });
  }, [sendMessage, webrtc]);

  if (!userInfo || !state.currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-900 text-white">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p>Setting up room...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 flex flex-col">
      {/* Header */}
       <div className="bg-gray-800 border-b border-gray-700 p-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-white">Room: {state.roomId}</h1>
            <p className="text-gray-400">
              {state.currentUser.name} ({state.currentUser.role})
            </p>
          </div>
          <div className="flex items-center space-x-4">
            <div className="text-sm text-gray-400">
              {state.users.length + 1} participant{state.users.length + 1 !== 1 ? 's' : ''}
            </div>
            <button
              onClick={() => setShowChat(!showChat)}
              className={`px-4 py-2 rounded-lg transition-colors ${
                showChat
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              }`}
            >
              Chat
            </button>
          </div>
        </div>
      </div>
      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 p-4">
          {state.activeStream === 'whiteboard' ? (
            <Whiteboard socket={socket} onDraw={sendDrawData} initialDrawingData={drawingData} />
          ) : (
            <VideoGrid
              localVideoRef={webrtc.localVideoRef}
              remoteVideos={webrtc.remoteVideos}
              users={[state.currentUser, ...state.users]}
              activeStream={state.activeStream}
            />
          )}
        </div>

        {showChat && (
          <div className="w-80 bg-gray-800 border-l border-gray-700">
            <Chat socket={socket} sendMessage={sendMessage} />
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="bg-gray-800 border-t border-gray-700 p-4">
        <div className="flex items-center justify-between">
          <BandwidthMonitor />
          <Controls
            currentUser={state.currentUser}
            activeStream={state.activeStream}
            onToggleAudio={webrtc.toggleAudio}
            onToggleVideo={webrtc.toggleVideo}
            onStartScreenShare={webrtc.startScreenShare}
            onStopScreenShare={webrtc.stopScreenShare}
            onStartWhiteboard={webrtc.startWhiteboard}
            onStopWhiteboard={webrtc.stopWhiteboard}
            onSetActiveStream={(stream) => dispatch({ type: 'SET_ACTIVE_STREAM', payload: stream })}
          />
          <div className="text-sm text-gray-400">
            {state.isConnected ? '🟢 Connected' : '🔴 Disconnected'}
          </div>
        </div>
      </div>
    </div>
  );
}