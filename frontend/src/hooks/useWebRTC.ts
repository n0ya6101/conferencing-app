'use client';

import { useRef, useState, useCallback, useEffect, createRef } from 'react';
import { User, SignalingMessage } from '@/types';
import { useRoom } from '@/context/RoomContext';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export function useWebRTC(socket: WebSocket | null) {
  const { state, dispatch } = useRoom();
  const { currentUser, users } = state;
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRefs = useRef<{ [userId: string]: React.RefObject<HTMLVideoElement> }>({});
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const peerConnections = useRef<{ [userId: string]: RTCPeerConnection }>({});

  // Ensure refs are created for all users. Using useRef avoids race conditions.
  users.forEach(user => {
    if (!remoteVideoRefs.current[user.id]) {
      remoteVideoRefs.current[user.id] = createRef<HTMLVideoElement>();
    }
  });

  useEffect(() => {
    const initializeMedia = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        setLocalStream(stream);
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
      } catch (error) {
        console.error('Failed to access media devices:', error);
      }
    };

    if (currentUser) {
      initializeMedia();
    }

    return () => {
      localStream?.getTracks().forEach(track => track.stop());
      Object.values(peerConnections.current).forEach(pc => pc.close());
    };
  }, [currentUser]);

  const createPeerConnection = useCallback((userId: string) => {
    const pc = new RTCPeerConnection(ICE_SERVERS);

    pc.onicecandidate = (event) => {
      if (event.candidate && socket) {
        socket.send(JSON.stringify({
          type: 'ice-candidate',
          data: { candidate: event.candidate, targetUserId: userId },
        }));
      }
    };

    pc.ontrack = (event) => {
      const remoteRefs = remoteVideoRefs.current;
      if (remoteRefs[userId] && remoteRefs[userId].current) {
        remoteRefs[userId].current!.srcObject = event.streams[0];
      }
    };

    if (localStream) {
      localStream.getTracks().forEach(track => {
        pc.addTrack(track, localStream);
      });
    }

    peerConnections.current[userId] = pc;
    return pc;
  }, [localStream, socket]);

  useEffect(() => {
    if (!socket || !localStream || !currentUser) return;

    users.forEach(async (user) => {
      if (user.id !== currentUser.id && !peerConnections.current[user.id]) {
        const pc = createPeerConnection(user.id);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.send(JSON.stringify({
          type: 'offer',
          data: { offer, targetUserId: user.id },
        }));
      }
    });
  }, [users, createPeerConnection, localStream, socket, currentUser]);

  const handleSignal = useCallback(async (message: SignalingMessage) => {
    const fromUserId = message.data.fromUserId;
    if (!fromUserId) return;

    let pc = peerConnections.current[fromUserId];
    if (!pc) {
      pc = createPeerConnection(fromUserId);
    }

    if (message.type === 'offer') {
      await pc.setRemoteDescription(new RTCSessionDescription(message.data.offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      if (socket) {
        socket.send(JSON.stringify({
          type: 'answer',
          data: { answer, targetUserId: fromUserId },
        }));
      }
    } else if (message.type === 'answer') {
      await pc.setRemoteDescription(new RTCSessionDescription(message.data.answer));
    } else if (message.type === 'ice-candidate' && message.data.candidate) {
      await pc.addIceCandidate(new RTCIceCandidate(message.data.candidate));
    }
  }, [socket, createPeerConnection]);

  const toggleAudio = useCallback(() => {
    if (!localStream || !currentUser) return;
    const audioTrack = localStream.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.enabled = !audioTrack.enabled;
      dispatch({ 
        type: 'UPDATE_USER', 
        payload: { ...currentUser, isAudioMuted: !audioTrack.enabled } 
      });
    }
  }, [localStream, currentUser, dispatch]);

  const toggleVideo = useCallback(() => {
    if (!localStream || !currentUser) return;
    const videoTrack = localStream.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.enabled = !videoTrack.enabled;
      dispatch({ 
        type: 'UPDATE_USER', 
        payload: { ...currentUser, isVideoOn: videoTrack.enabled } 
      });
    }
  }, [localStream, currentUser, dispatch]);

  const startScreenShare = useCallback(async () => {
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      const screenTrack = screenStream.getVideoTracks()[0];
      
      Object.values(peerConnections.current).forEach(pc => {
        const sender = pc.getSenders().find(s => s.track?.kind === 'video');
        sender?.replaceTrack(screenTrack);
      });

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = new MediaStream([screenTrack]);
      }
      
      screenTrack.onended = () => stopScreenShare();
    } catch (error) {
      console.error('Failed to start screen sharing:', error);
    }
  }, [localStream]);

  const stopScreenShare = useCallback(() => {
    if (!localStream) return;
    const cameraTrack = localStream.getVideoTracks()[0];
    Object.values(peerConnections.current).forEach(pc => {
      const sender = pc.getSenders().find(s => s.track?.kind === 'video');
      sender?.replaceTrack(cameraTrack);
    });
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  const startWhiteboard = useCallback(() => console.log('Starting whiteboard'), []);
  const stopWhiteboard = useCallback(() => console.log('Stopping whiteboard'), []);

  return {
    localVideoRef,
    remoteVideos: remoteVideoRefs.current,
    localStream,
    handleSignal,
    toggleAudio,
    toggleVideo,
    startScreenShare,
    stopScreenShare,
    startWhiteboard,
    stopWhiteboard,
  };
}





