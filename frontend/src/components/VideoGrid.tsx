'use client';

import { RefObject } from 'react';
import { User, StreamType } from '@/types';

interface VideoGridProps {
  localVideoRef: RefObject<HTMLVideoElement>;
  remoteVideos: { [userId: string]: RefObject<HTMLVideoElement> };
  users: User[];
  activeStream: StreamType | null;
}

export default function VideoGrid({ 
  localVideoRef, 
  remoteVideos, 
  users, 
  activeStream 
}: VideoGridProps) {
  const getGridClass = () => {
    const totalUsers = users.length;
    if (totalUsers === 1) return 'grid-1';
    if (totalUsers === 2) return 'grid-2';
    if (totalUsers <= 4) return 'grid-4';
    return 'grid-many';
  };

  return (
    <div className={`video-grid ${getGridClass()} h-full`}>
      {/* Local Video */}
      <div className="relative bg-gray-800 rounded-lg overflow-hidden">
        <video
          ref={localVideoRef}
          autoPlay
          muted
          playsInline
          className="w-full h-full object-cover"
        />
        <div className="absolute bottom-2 left-2 bg-black bg-opacity-60 text-white px-2 py-1 rounded text-sm">
          {users[0]?.name} (You)
          {users[0]?.isAudioMuted && ' 🔇'}
          {!users[0]?.isVideoOn && ' 📹'}
        </div>
        {activeStream && (
          <div className="absolute top-2 right-2 bg-red-600 text-white px-2 py-1 rounded text-xs">
            {activeStream === 'screen' && '📺 Screen'}
            {activeStream === 'whiteboard' && '📝 Whiteboard'}
            {activeStream === 'video' && '📹 Video'}
          </div>
        )}
      </div>

      {/* Remote Videos */}
      {users.slice(1).map((user) => (
        <div key={user.id} className="relative bg-gray-800 rounded-lg overflow-hidden">
          <video
            ref={remoteVideos[user.id]}
            autoPlay
            playsInline
            className="w-full h-full object-cover"
          />
          <div className="absolute bottom-2 left-2 bg-black bg-opacity-60 text-white px-2 py-1 rounded text-sm">
            {user.name}
            {user.isAudioMuted && ' 🔇'}
            {!user.isVideoOn && ' 📹'}
          </div>
          {user.role === 'teacher' && (
            <div className="absolute top-2 left-2 bg-purple-600 text-white px-2 py-1 rounded text-xs">
              Teacher
            </div>
          )}
        </div>
      ))}
    </div>
  );
}