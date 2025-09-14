'use client';

import { useRef, useState, useCallback, useEffect } from 'react';
import { User } from '@/types';

export function useWebRTC(socket: WebSocket | null, currentUser: User | null) {
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const [remoteVideos] = useState<{ [userId: string]: React.RefObject<HTMLVideoElement> }>({});
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const peerConnections = useRef<{ [userId: string]: RTCPeerConnection }>({});

  // Initialize local media
  useEffect(() => {
    if (!currentUser) return;

    const initializeMedia = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
        
        setLocalStream(stream);
        
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
      } catch (error) {
        console.error('Failed to access media devices:', error);
      }
    };

    initializeMedia();

    return () => {
      if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [currentUser]);

  const toggleAudio = useCallback(() => {
    if (!localStream) return;
    
    const audioTrack = localStream.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.enabled = !audioTrack.enabled;
      // Update user state via WebSocket
    }
  }, [localStream]);

  const toggleVideo = useCallback(() => {
    if (!localStream) return;
    
    const videoTrack = localStream.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.enabled = !videoTrack.enabled;
      // Update user state via WebSocket
    }
  }, [localStream]);

  const startScreenShare = useCallback(async () => {
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });
      
      // Replace video track in all peer connections
      const videoTrack = screenStream.getVideoTracks()[0];
      Object.values(peerConnections.current).forEach(pc => {
        const sender = pc.getSenders().find(s => 
          s.track && s.track.kind === 'video'
        );
        if (sender) {
          sender.replaceTrack(videoTrack);
        }
      });
      
      // Update local video
      if (localVideoRef.current) {
        const newStream = new MediaStream([
          videoTrack,
          ...localStream?.getAudioTracks() || []
        ]);
        localVideoRef.current.srcObject = newStream;
      }
      
    } catch (error) {
      console.error('Failed to start screen sharing:', error);
    }
  }, [localStream]);

  const stopScreenShare = useCallback(async () => {
    try {
      const cameraStream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false,
      });
      
      const videoTrack = cameraStream.getVideoTracks()[0];
      
      // Replace screen share with camera in all peer connections
      Object.values(peerConnections.current).forEach(pc => {
        const sender = pc.getSenders().find(s => 
          s.track && s.track.kind === 'video'
        );
        if (sender) {
          sender.replaceTrack(videoTrack);
        }
      });
      
      // Update local video
      if (localVideoRef.current && localStream) {
        const newStream = new MediaStream([
          videoTrack,
          ...localStream.getAudioTracks()
        ]);
        localVideoRef.current.srcObject = newStream;
        setLocalStream(newStream);
      }
      
    } catch (error) {
      console.error('Failed to stop screen sharing:', error);
    }
  }, [localStream]);

  const startWhiteboard = useCallback(() => {
    // Whiteboard will be handled by the Whiteboard component
    console.log('Starting whiteboard');
  }, []);

  const stopWhiteboard = useCallback(() => {
    console.log('Stopping whiteboard');
  }, []);

  return {
    localVideoRef,
    remoteVideos,
    localStream,
    toggleAudio,
    toggleVideo,
    startScreenShare,
    stopScreenShare,
    startWhiteboard,
    stopWhiteboard,
  };
}