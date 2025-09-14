'use client';

import { useRef, useEffect, useState, useCallback, RefObject } from 'react';
import { DrawData } from '@/types';

interface WhiteboardProps {
  socket: WebSocket | null;
  onDraw: (data: DrawData) => void;
  initialDrawingData: DrawData[];
}

export default function Whiteboard({ socket, onDraw, initialDrawingData }: WhiteboardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [color, setColor] = useState('#FFFFFF');
  const [lineWidth, setLineWidth] = useState(2);
  const lastPosition = useRef<{ x: number; y: number } | null>(null);

  const getCanvasContext = () => {
    const canvas = canvasRef.current;
    return canvas ? canvas.getContext('2d') : null;
  };

  const drawLine = useCallback((data: DrawData) => {
    const ctx = getCanvasContext();
    if (!ctx) return;
    
    ctx.beginPath();
    ctx.moveTo(data.x0, data.y0);
    ctx.lineTo(data.x1, data.y1);
    ctx.strokeStyle = data.tool === 'eraser' ? '#000000' : data.color; 
    ctx.lineWidth = data.lineWidth;
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = data.tool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.stroke();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = getCanvasContext();
    if(!ctx) return;

    const resizeCanvas = () => {
        const parent = canvas.parentElement;
        if(parent) {
            canvas.width = parent.clientWidth;
            canvas.height = parent.clientHeight;
            ctx.fillStyle = '#000000'; // Set background to black
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            // Redraw existing lines
            initialDrawingData.forEach(drawLine);
        }
    };
    
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    return () => window.removeEventListener('resize', resizeCanvas);
  }, [initialDrawingData, drawLine]);
  
  const startDrawing = (e: React.MouseEvent) => {
    const { offsetX, offsetY } = e.nativeEvent;
    setIsDrawing(true);
    lastPosition.current = { x: offsetX, y: offsetY };
  };

  const draw = (e: React.MouseEvent) => {
    if (!isDrawing || !lastPosition.current) return;
    const { offsetX, offsetY } = e.nativeEvent;
    
    const drawData: DrawData = {
        x0: lastPosition.current.x,
        y0: lastPosition.current.y,
        x1: offsetX,
        y1: offsetY,
        color,
        lineWidth,
        tool,
    };

    drawLine(drawData); // Draw locally
    onDraw(drawData); // Send to others
    
    lastPosition.current = { x: offsetX, y: offsetY };
  };

  const stopDrawing = () => {
    setIsDrawing(false);
    lastPosition.current = null;
  };
  
  const clearCanvas = () => {
      const ctx = getCanvasContext();
      if(!ctx || !canvasRef.current) return;
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      
  };


  return (
    <div className="h-full w-full flex flex-col bg-black rounded-lg">
      {/* Toolbar */}
      <div className="flex items-center justify-between p-4 bg-gray-100 border-b">
        <div className="flex items-center space-x-4">
          <div className="flex space-x-2">
            <button
              onClick={() => setTool('pen')}
              className={`p-2 rounded ${
                tool === 'pen' 
                  ? 'bg-blue-600 text-white' 
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              ✏️ Pen
            </button>
            <button
              onClick={() => setTool('eraser')}
              className={`p-2 rounded ${
                tool === 'eraser' 
                  ? 'bg-blue-600 text-white' 
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              🧹 Eraser
            </button>
          </div>
          
          <div className="flex items-center space-x-2">
            <label className="text-sm font-medium">Color:</label>
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="w-8 h-8 border-0 rounded cursor-pointer"
            />
          </div>
          
          <div className="flex items-center space-x-2">
            <label className="text-sm font-medium">Size:</label>
            <input
              type="range"
              min="1"
              max="20"
              value={lineWidth}
              onChange={(e) => setLineWidth(Number(e.target.value))}
              className="w-20"
            />
            <span className="text-sm">{lineWidth}px</span>
          </div>
        </div>
        
        <button
          onClick={clearCanvas}
          className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 transition-colors"
        >
          Clear
        </button>
      </div>
      {/* Canvas */}
      <div className="flex-1 relative">
        <canvas
          ref={canvasRef}
          className="absolute top-0 left-0"
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
        />
      </div>
    </div>
  );
}