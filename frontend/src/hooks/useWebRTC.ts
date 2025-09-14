'use client';

import { useRef, useState, useCallback, useEffect, createRef } from 'react';
import { User, SignalingMessage } from '@/types';
import { useRoom } from '@/context/RoomContext';

const ICE_SERVERS = { 
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' }
  ] 
};

export function useWebRTC(socket: WebSocket | null) {
  const { state, dispatch } = useRoom();
  const { currentUser, users } = state;
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRefs = useRef<{ [userId: string]: React.RefObject<HTMLVideoElement> }>({});
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const peerConnections = useRef<{ [userId: string]: RTCPeerConnection }>({});
  const dataChannels = useRef<{ [userId: string]: RTCDataChannel }>({});

  // Create refs for all users
  useEffect(() => {
    const allUsers = currentUser ? [currentUser, ...users] : users;
    allUsers.forEach(user => {
      if (!remoteVideoRefs.current[user.id]) {
        remoteVideoRefs.current[user.id] = createRef<HTMLVideoElement>();
      }
    });
  }, [users, currentUser]);

  useEffect(() => {
    const initializeMedia = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
          .catch(async err => {
            console.error('Failed to access media devices:', err);
            return await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
          })
          .catch(async err => {
            console.error('Failed to access audio only:', err);
            return await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          })
          .catch(err => {
            console.error('Failed to access any media devices:', err);
            return null;
          });
        
        if (stream) {
          setLocalStream(stream);
          if (localVideoRef.current) localVideoRef.current.srcObject = stream;
          
          // After getting local stream, create offers for all existing users
          if (socket && currentUser) {
            users.forEach(user => {
              if (user.id !== currentUser.id) {
                createPeerConnection(user.id);
              }
            });
          }
        }
      } catch (error) {
        console.error('Unexpected error accessing media devices:', error);
      }
    };
    
    if (currentUser) initializeMedia();
    
    return () => {
      localStream?.getTracks().forEach(track => track.stop());
      Object.values(peerConnections.current).forEach(pc => pc.close());
    };
  }, [currentUser]);

  useEffect(() => {
    // Make peer connections available for bandwidth monitoring
    if (typeof window !== 'undefined') {
      (window as any).peerConnections = peerConnections.current;
    }
    
    return () => {
      if (typeof window !== 'undefined' && (window as any).peerConnections) {
        delete (window as any).peerConnections;
      }
    };
  }, []);

  const createPeerConnection = useCallback((userId: string) => {
    if (peerConnections.current[userId]) {
      return peerConnections.current[userId];
    }

    const pc = new RTCPeerConnection(ICE_SERVERS);

    // Create data channel for whiteboard and chat
    const dc = pc.createDataChannel('messaging', { negotiated: true, id: 0 });
    dataChannels.current[userId] = dc;
    
    dc.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === 'whiteboard-draw') {
          // Handle whiteboard drawing
          if (typeof window !== 'undefined' && (window as any).handleWhiteboardDraw) {
            (window as any).handleWhiteboardDraw(message.data);
          }
        } else if (message.type === 'chat-message') {
          // Handle chat message
          dispatch({ type: 'ADD_MESSAGE', payload: message.data });
        }
      } catch (error) {
        console.error('Failed to parse data channel message:', error);
      }
    };

    dc.onopen = () => {
      console.log('Data channel connected with', userId);
    };

    pc.onicecandidate = (event) => {
      if (event.candidate && socket) {
        socket.send(JSON.stringify({
          type: 'ice-candidate',
          data: { candidate: event.candidate, targetUserId: userId },
        }));
      }
    };

    pc.ontrack = (event) => {
      console.log('Received track from', userId);
      if (remoteVideoRefs.current[userId]?.current) {
        remoteVideoRefs.current[userId].current!.srcObject = event.streams[0];
      }
    };

    pc.onnegotiationneeded = async () => {
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        if (socket) {
          socket.send(JSON.stringify({
            type: 'offer',
            data: { offer, targetUserId: userId },
          }));
        }
      } catch (error) {
        console.error('Error during negotiation:', error);
      }
    };

    // Add local tracks if available
    if (localStream) {
      localStream.getTracks().forEach(track => {
        pc.addTrack(track, localStream);
      });
    }

    peerConnections.current[userId] = pc;
    return pc;
  }, [localStream, socket, dispatch]);

  useEffect(() => {
    if (!socket || !localStream || !currentUser) return;

    // Create peer connections for all users
    users.forEach(user => {
      if (user.id !== currentUser.id && !peerConnections.current[user.id]) {
        createPeerConnection(user.id);
      }
    });

    return () => {
      Object.keys(peerConnections.current).forEach(userId => {
        if (!users.some(user => user.id === userId) && userId !== currentUser.id) {
          peerConnections.current[userId].close();
          delete peerConnections.current[userId];
          delete dataChannels.current[userId];
        }
      });
    };
  }, [users, localStream, socket, currentUser, createPeerConnection]);

  const handleSignal = useCallback(async (message: SignalingMessage) => {
    const fromUserId = message.data.fromUserId;
    if (!fromUserId) return;

    let pc = peerConnections.current[fromUserId];
    if (!pc) pc = createPeerConnection(fromUserId);

    try {
      if (message.type === 'offer') {
        await pc.setRemoteDescription(new RTCSessionDescription(message.data.offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        if (socket) {
          socket.send(JSON.stringify({ 
            type: 'answer', 
            data: { answer, targetUserId: fromUserId } 
          }));
        }
      } else if (message.type === 'answer') {
        await pc.setRemoteDescription(new RTCSessionDescription(message.data.answer));
      } else if (message.type === 'ice-candidate' && message.data.candidate) {
        await pc.addIceCandidate(new RTCIceCandidate(message.data.candidate));
      }
    } catch (error) {
      console.error('Error handling signal:', error);
    }
  }, [socket, createPeerConnection]);

  const sendDataToAll = useCallback((data: any) => {
    Object.values(dataChannels.current).forEach(dc => {
      if (dc.readyState === 'open') {
        dc.send(JSON.stringify(data));
      }
    });
  }, []);

  const toggleAudio = useCallback(() => {
    if (!localStream || !currentUser) return;
    const audioTrack = localStream.getAudioTracks()[0];
    if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        dispatch({
            type: 'UPDATE_USER',
            payload: { id: currentUser.id, isAudioMuted: !audioTrack.enabled },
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
              payload: { id: currentUser.id, isVideoOn: videoTrack.enabled },
          });
      }
  }, [localStream, currentUser, dispatch]);

  const startScreenShare = useCallback(async () => {
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ 
        video: true, 
        audio: true 
      }).catch(err => {
        console.error('Failed to share screen with audio:', err);
        return navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      });

      if (!screenStream) {
        console.error('Failed to start screen sharing');
        return;
      }

      // Replace both audio and video tracks in all peer connections
      const videoTrack = screenStream.getVideoTracks()[0];
      const audioTrack = screenStream.getAudioTracks()[0];
      
      Object.values(peerConnections.current).forEach(pc => {
        if (videoTrack) {
          const videoSender = pc.getSenders().find(s => s.track?.kind === 'video');
          if (videoSender) videoSender.replaceTrack(videoTrack);
        }
        
        if (audioTrack) {
          const audioSender = pc.getSenders().find(s => s.track?.kind === 'audio');
          if (audioSender) audioSender.replaceTrack(audioTrack);
        }
      });

      // Create a new stream with both audio and video for local display
      const newStream = new MediaStream();
      if (videoTrack) newStream.addTrack(videoTrack);
      if (audioTrack) newStream.addTrack(audioTrack);
      
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = newStream;
      }
      
      screenStream.getTracks().forEach(track => {
        track.onended = () => stopScreenShare();
      });

      dispatch({
        type: 'UPDATE_USER',
        payload: { id: currentUser!.id, isScreenSharing: true },
      });
      
    } catch (error) {
      console.error('Failed to start screen sharing:', error);
    }
  }, [localStream, currentUser, dispatch]);

  const stopScreenShare = useCallback(() => {
    if (!localStream || !currentUser) return;
    
    const cameraTrack = localStream.getVideoTracks()[0];
    const microphoneTrack = localStream.getAudioTracks()[0];
    
    Object.values(peerConnections.current).forEach(pc => {
      if (cameraTrack) {
        const videoSender = pc.getSenders().find(s => s.track?.kind === 'video');
        if (videoSender) videoSender.replaceTrack(cameraTrack);
      }
      
      if (microphoneTrack) {
        const audioSender = pc.getSenders().find(s => s.track?.kind === 'audio');
        if (audioSender) audioSender.replaceTrack(microphoneTrack);
      }
    });
    
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream;
    }

    dispatch({
      type: 'UPDATE_USER',
      payload: { id: currentUser.id, isScreenSharing: false },
    });
  }, [localStream, currentUser, dispatch]);

  const startWhiteboard = useCallback(() => {
    if (!currentUser) return;
    
    dispatch({
      type: 'UPDATE_USER',
      payload: { 
        id: currentUser.id, 
        isWhiteboardActive: true,
        isScreenSharing: false
      },
    });
    
    dispatch({ type: 'SET_ACTIVE_STREAM', payload: 'whiteboard' });
  }, [currentUser, dispatch]);

  const stopWhiteboard = useCallback(() => {
    if (!currentUser) return;
    
    dispatch({
      type: 'UPDATE_USER',
      payload: { 
        id: currentUser.id, 
        isWhiteboardActive: false 
      },
    });
    
    dispatch({ type: 'SET_ACTIVE_STREAM', payload: 'video' });
  }, [currentUser, dispatch]);

  return {
    localVideoRef,
    remoteVideos: remoteVideoRefs.current,
    handleSignal,
    toggleAudio,
    toggleVideo,
    startScreenShare,
    stopScreenShare,
    startWhiteboard,
    stopWhiteboard,
    sendDataToAll,
  };
}