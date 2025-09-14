'use client';

import { useBandwidth } from '@/hooks/useBandwidth';

export default function BandwidthMonitor() {
  const { stats } = useBandwidth();

  const formatSpeed = (bytesPerSecond: number) => {
    if (bytesPerSecond < 1024) return `${bytesPerSecond.toFixed(0)} B/s`;
    if (bytesPerSecond < 1024 * 1024) return `${(bytesPerSecond / 1024).toFixed(1)} KB/s`;
    return `${(bytesPerSecond / (1024 * 1024)).toFixed(1)} MB/s`;
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  };

  return (
    <div className="flex items-center space-x-4 text-sm text-gray-400">
      <div className="flex items-center space-x-2">
        <span className="text-green-400">↓</span>
        <div>
          <div>{formatSpeed(stats.download.speed)}</div>
          <div className="text-xs">{formatBytes(stats.download.bytesReceived)}</div>
        </div>
      </div>
      <div className="flex items-center space-x-2">
        <span className="text-blue-400">↑</span>
        <div>
          <div>{formatSpeed(stats.upload.speed)}</div>
          <div className="text-xs">{formatBytes(stats.upload.bytesSent)}</div>
        </div>
      </div>
    </div>
  );
}