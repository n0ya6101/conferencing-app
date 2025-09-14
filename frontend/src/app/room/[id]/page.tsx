'use client';

import VideoRoom from '@/components/VideoRoom';
import { RoomProvider } from '@/context/RoomContext';

interface Params {
  id: string;
}

export default function RoomPage({ params }: { params: Params }) {
  const { id } = params;

  return (
    <RoomProvider roomId={id}>
      <VideoRoom />
    </RoomProvider>
  );
}