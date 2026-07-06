/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { TimelineClip, Transition } from './types';
import MediaPool from './components/MediaPool';
import Inspector from './components/Inspector';
import Timeline from './components/Timeline';
import VideoPlayer from './components/VideoPlayer';
import { Film, Trash2, Sparkles, HelpCircle } from 'lucide-react';

const DEFAULT_CLIPS: TimelineClip[] = [
  {
    id: 'clip-default-fire',
    name: 'Campfire Sparks',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    originalDuration: 15,
    trimStart: 0.0,
    trimEnd: 6.5,
    volume: 0.8,
    speed: 1.0,
  },
  {
    id: 'clip-default-canyon',
    name: 'Desert Canyon Flyover',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
    originalDuration: 14.2,
    trimStart: 0.0,
    trimEnd: 7.0,
    volume: 0.8,
    speed: 1.0,
  },
  {
    id: 'clip-default-surf',
    name: 'Surfing the Waves',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4',
    originalDuration: 15,
    trimStart: 1.5,
    trimEnd: 9.0,
    volume: 0.8,
    speed: 1.0,
  }
];

const DEFAULT_TRANSITIONS: Transition[] = [
  { type: 'fade', duration: 1.2 },
  { type: 'blur', duration: 1.5 }
];

export default function App() {
  const [clips, setClips] = useState<TimelineClip[]>(DEFAULT_CLIPS);
  const [transitions, setTransitions] = useState<Transition[]>(DEFAULT_TRANSITIONS);
  const [selectedClipId, setSelectedClipId] = useState<string | null>('clip-default-fire');
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const selectedClip = clips.find((c) => c.id === selectedClipId) || null;

  // Add standard new clip
  const handleAddClip = (clipInfo: Omit<TimelineClip, 'id'>) => {
    const newId = `clip-${Date.now()}`;
    const newClip: TimelineClip = {
      id: newId,
      ...clipInfo,
    };

    setClips((prev) => {
      const nextClips = [...prev, newClip];
      // Keep transitions synced: whenever N increases, we add a Transition item for the slot
      if (nextClips.length > 1) {
        setTransitions((trans) => [...trans, { type: 'none', duration: 1.0 }]);
      }
      return nextClips;
    });

    // Auto-select the newly added clip
    setSelectedClipId(newId);
  };

  // Update a single clip's properties (trim, speed, volume, etc)
  const handleUpdateClip = (updated: TimelineClip) => {
    setClips((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  };

  // Delete clip from timeline
  const handleDeleteClip = (id: string) => {
    const index = clips.findIndex((c) => c.id === id);
    if (index === -1) return;

    // Reset selected ID if we delete the selected clip
    if (selectedClipId === id) {
      setSelectedClipId(null);
    }

    setClips((prev) => {
      const nextClips = prev.filter((c) => c.id !== id);

      // Keep transitions synced
      setTransitions((trans) => {
        if (prev.length <= 1) return [];
        // If we deleted the last item, remove transitions[index - 1]
        // Otherwise, remove transitions[index]
        if (index === prev.length - 1) {
          return trans.filter((_, idx) => idx !== index - 1);
        } else {
          return trans.filter((_, idx) => idx !== index);
        }
      });

      return nextClips;
    });

    // Reset playhead back to start to stay safe
    setCurrentTime(0);
    setIsPlaying(false);
  };

  // Update transition type/duration
  const handleUpdateTransition = (index: number, updated: Transition) => {
    setTransitions((prev) => prev.map((t, i) => (i === index ? updated : t)));
  };

  // Reorder/shift clips left or right
  const handleReorderClips = (startIndex: number, endIndex: number) => {
    if (startIndex < 0 || startIndex >= clips.length || endIndex < 0 || endIndex >= clips.length) return;

    setClips((prev) => {
      const result = [...prev];
      const [removed] = result.splice(startIndex, 1);
      result.splice(endIndex, 0, removed);
      return result;
    });

    // Reset playhead to start for synchronization
    setCurrentTime(0);
    setIsPlaying(false);
  };

  // Clear timeline project
  const handleResetProject = () => {
    if (window.confirm('Are you sure you want to clear your timeline? This will remove all clips.')) {
      setClips([]);
      setTransitions([]);
      setSelectedClipId(null);
      setCurrentTime(0);
      setIsPlaying(false);
    }
  };

  return (
    <div id="video-editor-app" className="flex flex-col h-screen w-screen bg-[#0a0a0b] font-sans text-gray-400 select-none overflow-hidden">
      {/* 1. Elegant Dark Header Navigation Bar */}
      <header className="h-14 border-b border-white/5 flex items-center justify-between px-6 bg-[#0f0f12] shrink-0">
        <div className="flex items-center space-x-8">
          <div className="flex items-center space-x-2.5">
            <div className="w-6 h-6 bg-indigo-600 rounded flex items-center justify-center">
              <div className="w-2 h-2 bg-white rounded-full"></div>
            </div>
            <span className="text-white font-semibold tracking-tight text-sm">
              VELOCITY<span className="text-indigo-500">EDIT</span>
            </span>
            <span className="text-[9px] bg-indigo-500/10 border border-indigo-500/20 px-1.5 py-0.2 rounded font-semibold text-indigo-300">
              Studio v2.5
            </span>
          </div>
          <div className="hidden md:flex items-center space-x-5 text-xs font-medium">
            <span className="text-white border-b-2 border-indigo-500 py-4 cursor-pointer">Edit</span>
            <span className="text-gray-500 hover:text-white py-4 transition cursor-pointer">Review</span>
            <span className="text-gray-500 hover:text-white py-4 transition cursor-pointer">Color</span>
            <span className="text-gray-500 hover:text-white py-4 transition cursor-pointer">Export</span>
          </div>
        </div>

        {/* Global Toolbar Action buttons */}
        <div className="flex items-center space-x-4">
          <span className="text-[11px] bg-white/5 px-2.5 py-1 rounded text-gray-400">
            Project: Cinematic_Edit_v2
          </span>
          <button
            id="clear-timeline-btn"
            onClick={handleResetProject}
            disabled={clips.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-transparent hover:bg-red-950/40 text-gray-400 hover:text-red-300 border border-white/5 hover:border-red-900 rounded text-xs transition cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>
      </header>

      {/* 2. Main Editing Workspace (Top Split-view Panel) */}
      <div className="flex flex-1 min-h-0 relative">
        {/* Left Side: Media Pool */}
        <div className="w-80 shrink-0 h-full border-r border-white/5 bg-[#0f0f12]">
          <MediaPool onAddClip={handleAddClip} />
        </div>

        {/* Center: Canvas Preview Screen */}
        <div className="flex-1 h-full bg-[#050507]">
          <VideoPlayer
            clips={clips}
            transitions={transitions}
            currentTime={currentTime}
            onTimeUpdate={setCurrentTime}
            isPlaying={isPlaying}
            onPlayPause={setIsPlaying}
            selectedClipId={selectedClipId}
          />
        </div>

        {/* Right Side: Clip Property Inspector */}
        <div className="w-80 shrink-0 h-full border-l border-white/5 bg-[#0f0f12]">
          <Inspector
            selectedClip={selectedClip}
            onUpdateClip={handleUpdateClip}
            onDeleteClip={handleDeleteClip}
          />
        </div>
      </div>

      {/* 3. Bottom Timeline Panel */}
      <div className="h-64 shrink-0 border-t border-white/5 bg-[#0a0a0c]">
        <Timeline
          clips={clips}
          transitions={transitions}
          selectedClipId={selectedClipId}
          onSelectClip={setSelectedClipId}
          onUpdateClip={handleUpdateClip}
          onDeleteClip={handleDeleteClip}
          onUpdateTransition={handleUpdateTransition}
          onReorderClips={handleReorderClips}
          currentTime={currentTime}
          onSeek={setCurrentTime}
        />
      </div>
    </div>
  );
}
