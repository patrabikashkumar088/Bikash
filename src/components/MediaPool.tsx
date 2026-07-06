/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import { STOCK_CLIPS, TimelineClip } from '../types';
import { Film, Plus, Upload, Play, Info } from 'lucide-react';

interface MediaPoolProps {
  onAddClip: (clip: Omit<TimelineClip, 'id'>) => void;
}

export default function MediaPool({ onAddClip }: MediaPoolProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [hoverClipId, setHoverClipId] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  // Read video file metadata to find duration and create object URL
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setIsImporting(true);
    const file = files[0];
    const objectUrl = URL.createObjectURL(file);

    // Create a temporary video element to get exact duration
    const tempVideo = document.createElement('video');
    tempVideo.src = objectUrl;
    tempVideo.preload = 'metadata';

    tempVideo.onloadedmetadata = () => {
      onAddClip({
        name: file.name.replace(/\.[^/.]+$/, ""), // strip extension
        videoUrl: objectUrl,
        originalDuration: tempVideo.duration || 10,
        trimStart: 0,
        trimEnd: tempVideo.duration || 10,
        volume: 1.0,
        speed: 1.0,
      });
      setIsImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    };

    tempVideo.onerror = () => {
      // Fallback
      onAddClip({
        name: file.name,
        videoUrl: objectUrl,
        originalDuration: 10,
        trimStart: 0,
        trimEnd: 10,
        volume: 1.0,
        speed: 1.0,
      });
      setIsImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
  };

  const handleAddStock = (stock: typeof STOCK_CLIPS[0]) => {
    onAddClip({
      name: stock.name,
      videoUrl: stock.videoUrl,
      originalDuration: stock.duration,
      trimStart: 0,
      trimEnd: stock.duration,
      volume: 1.0,
      speed: 1.0,
    });
  };

  return (
    <div id="media-pool-container" className="flex flex-col h-full bg-[#0f0f12] p-4 text-gray-400">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <Film className="w-4 h-4 text-indigo-400" />
          <h2 className="text-[10px] uppercase tracking-widest font-bold text-gray-500">Media Pool</h2>
        </div>
        <button
          id="upload-button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isImporting}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-800 disabled:text-gray-400 text-xs font-bold text-white rounded transition shadow-lg shadow-indigo-900/20 cursor-pointer"
        >
          <Upload className="w-3 h-3" />
          {isImporting ? 'Importing...' : 'IMPORT'}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*"
          onChange={handleFileUpload}
          className="hidden"
        />
      </div>

      <div className="flex-1 overflow-y-auto space-y-4 pr-1 scrollbar-thin">
        {/* Helper Note */}
        <div className="bg-white/5 border border-white/5 p-3 rounded-md text-[11px] text-gray-400 leading-relaxed flex gap-2">
          <Info className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
          <p>
            Double-click or click <Plus className="w-3 h-3 inline mb-0.5" /> to add clips to the timeline below. You can also import your own <b>local video files</b>!
          </p>
        </div>

        {/* Built-in Stock Section */}
        <div>
          <h3 className="text-[10px] uppercase tracking-widest font-bold text-gray-500 mb-3">Cinematic Stock Footage</h3>
          <div className="grid grid-cols-1 gap-2.5">
            {STOCK_CLIPS.map((stock) => (
              <div
                key={stock.id}
                id={`stock-clip-${stock.id}`}
                className="group relative bg-white/5 hover:bg-white/10 border border-white/5 rounded-lg p-2.5 flex items-center gap-3 transition cursor-pointer"
                onDoubleClick={() => handleAddStock(stock)}
              >
                {/* Visual Video Thumbnail Placeholder */}
                <div className="relative w-20 h-12 bg-black rounded overflow-hidden shrink-0 flex items-center justify-center">
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent z-10" />
                  <Film className="w-4 h-4 text-gray-600 group-hover:text-indigo-400 transition" />
                  
                  {/* Subtle video preview on hover */}
                  {hoverClipId === stock.id ? (
                    <video
                      src={stock.videoUrl}
                      muted
                      autoPlay
                      loop
                      playsInline
                      className="absolute inset-0 w-full h-full object-cover z-20"
                    />
                  ) : null}

                  <span className="absolute bottom-1 right-1 bg-black/70 px-1 text-[9px] text-gray-400 font-mono z-30 rounded">
                    {stock.duration.toFixed(1)}s
                  </span>
                </div>

                <div className="flex-1 min-w-0" onMouseEnter={() => setHoverClipId(stock.id)} onMouseLeave={() => setHoverClipId(null)}>
                  <p className="text-[11px] font-semibold text-white truncate group-hover:text-white transition">
                    {stock.name}
                  </p>
                  <p className="text-[9px] text-gray-500 uppercase tracking-widest mt-0.5 font-mono">
                    1080p • MP4
                  </p>
                </div>

                <button
                  id={`add-stock-${stock.id}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleAddStock(stock);
                  }}
                  className="p-1.5 bg-white/5 hover:bg-indigo-600 border border-white/5 text-gray-400 hover:text-white rounded transition"
                  title="Add to Timeline"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
