'use client';

import { useState, useEffect, useRef } from 'react';
import { BandwidthStats } from '@/types';

export function useBandwidth() {
  const [stats, setStats] = useState<BandwidthStats>({
    download: { bytesReceived: 0, speed: 0 },
    upload: { bytesSent: 0, speed: 0 },
  });

  const previousStats = useRef<{
    bytesReceived: number;
    bytesSent: number;
    timestamp: number;
  }>({
    bytesReceived: 0,
    bytesSent: 0,
    timestamp: Date.now(),
  });

  useEffect(() => {
    const updateStats = async () => {
      try {
        // Get all RTCPeerConnection instances from the global scope
        // This is a simplified approach - in a real app, you'd pass the connections
        const connections = (window as any).peerConnections || {};
        
        let totalBytesReceived = 0;
        let totalBytesSent = 0;

        // Calculate total bandwidth across all connections
        for (const connection of Object.values(connections)) {
          if (connection instanceof RTCPeerConnection) {
            const stats = await connection.getStats();
            
            stats.forEach((report: any) => {
              if (report.type === 'inbound-rtp' && report.mediaType === 'video') {
                totalBytesReceived += report.bytesReceived || 0;
              }
              if (report.type === 'outbound-rtp' && report.mediaType === 'video') {
                totalBytesSent += report.bytesSent || 0;
              }
            });
          }
        }

        const now = Date.now();
        const timeDiff = (now - previousStats.current.timestamp) / 1000; // seconds
        
        const downloadSpeed = timeDiff > 0 ? 
          (totalBytesReceived - previousStats.current.bytesReceived) / timeDiff : 0;
        const uploadSpeed = timeDiff > 0 ? 
          (totalBytesSent - previousStats.current.bytesSent) / timeDiff : 0;

        setStats({
          download: {
            bytesReceived: totalBytesReceived,
            speed: Math.max(0, downloadSpeed),
          },
          upload: {
            bytesSent: totalBytesSent,
            speed: Math.max(0, uploadSpeed),
          },
        });

        previousStats.current = {
          bytesReceived: totalBytesReceived,
          bytesSent: totalBytesSent,
          timestamp: now,
        };

      } catch (error) {
        console.error('Failed to get bandwidth stats:', error);
      }
    };

    const interval = setInterval(updateStats, 1000);
    return () => clearInterval(interval);
  }, []);

  return { stats };
}