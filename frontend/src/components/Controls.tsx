'use client';

import { User, StreamType } from '@/types';

interface ControlsProps {
  currentUser: User;
  activeStream: StreamType | null;
  onToggleAudio: () => void;
  onToggleVideo: () => void;
  onStartScreenShare: () => void;
  onStopScreenShare: () => void;
  onStartWhiteboard: () => void;
  onStopWhiteboard: () => void;
  onSetActiveStream: (stream: StreamType | null) => void;
}

export default function Controls({
  currentUser,
  activeStream,
  onToggleAudio,
  onToggleVideo,
  onStartScreenShare,
  onStopScreenShare,
  onStartWhiteboard,
  onStopWhiteboard,
  onSetActiveStream,
}: ControlsProps) {
  const handleStreamToggle = (streamType: StreamType) => {
    if (activeStream === streamType) {
      // Stop current stream
      if (streamType === 'screen') {
        onStopScreenShare();
      } else if (streamType === 'whiteboard') {
        onStopWhiteboard();
      } else if (streamType === 'video') {
        onToggleVideo();
      }
      onSetActiveStream(null);
    } else {
      // Stop any current stream first
      if (activeStream === 'screen') {
        onStopScreenShare();
      } else if (activeStream === 'whiteboard') {
        onStopWhiteboard();
      }
      
      // Start new stream
      if (streamType === 'screen') {
        onStartScreenShare();
      } else if (streamType === 'whiteboard') {
        onStartWhiteboard();
      } else if (streamType === 'video') {
        if (!currentUser.isVideoOn) {
          onToggleVideo();
        }
      }
      onSetActiveStream(streamType);
    }
  };

  return (
    <div className="flex items-center space-x-4">
      {/* Audio Control */}
      <button
        onClick={onToggleAudio}
        className={`p-3 rounded-full transition-colors ${
          currentUser.isAudioMuted
            ? 'bg-red-600 hover:bg-red-700 text-white'
            : 'bg-gray-700 hover:bg-gray-600 text-white'
        }`}
        title={currentUser.isAudioMuted ? 'Unmute' : 'Mute'}
      >
        {currentUser.isAudioMuted ? '🔇' : '🎤'}
      </button>

      {/* Video Control */}
      <button
        onClick={() => handleStreamToggle('video')}
        className={`p-3 rounded-full transition-colors ${
          activeStream === 'video'
            ? 'bg-blue-600 hover:bg-blue-700 text-white'
            : 'bg-gray-700 hover:bg-gray-600 text-white'
        }`}
        title={activeStream === 'video' ? 'Turn off camera' : 'Turn on camera'}
      >
        📹
      </button>

      {/* Screen Share (Teacher only) */}
      {currentUser.role === 'teacher' && (
        <button
          onClick={() => handleStreamToggle('screen')}
          className={`p-3 rounded-full transition-colors ${
            activeStream === 'screen'
              ? 'bg-green-600 hover:bg-green-700 text-white'
              : 'bg-gray-700 hover:bg-gray-600 text-white'
          }`}
          title={activeStream === 'screen' ? 'Stop screen share' : 'Share screen'}
        >
          📺
        </button>
      )}

      {/* Whiteboard (Teacher only) */}
      {currentUser.role === 'teacher' && (
        <button
          onClick={() => handleStreamToggle('whiteboard')}
          className={`p-3 rounded-full transition-colors ${
            activeStream === 'whiteboard'
              ? 'bg-purple-600 hover:bg-purple-700 text-white'
              : 'bg-gray-700 hover:bg-gray-600 text-white'
          }`}
          title={activeStream === 'whiteboard' ? 'Close whiteboard' : 'Open whiteboard'}
        >
          📝
        </button>
      )}

      {/* Leave Room */}
      <button
        onClick={() => {
          if (confirm('Are you sure you want to leave the room?')) {
            window.location.href = '/lobby';
          }
        }}
        className="p-3 rounded-full bg-red-600 hover:bg-red-700 text-white transition-colors"
        title="Leave room"
      >
        📞
      </button>
    </div>
  );
}