/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState, useEffect } from 'react';
import { TimelineClip, Transition, TransitionType, CalculatedClip } from '../types';
import { calculateTimeline, formatTimecode } from '../utils';
import { ZoomIn, ZoomOut, Sparkles, ChevronLeft, ChevronRight, Settings } from 'lucide-react';

interface TimelineProps {
  clips: TimelineClip[];
  transitions: Transition[];
  selectedClipId: string | null;
  onSelectClip: (id: string | null) => void;
  onUpdateClip: (updated: TimelineClip) => void;
  onDeleteClip: (id: string) => void;
  onUpdateTransition: (index: number, updated: Transition) => void;
  onReorderClips: (startIndex: number, endIndex: number) => void;
  currentTime: number;
  onSeek: (seconds: number) => void;
}

export default function Timeline({
  clips,
  transitions,
  selectedClipId,
  onSelectClip,
  onUpdateClip,
  onDeleteClip,
  onUpdateTransition,
  onReorderClips,
  currentTime,
  onSeek,
}: TimelineProps) {
  const [pixelsPerSecond, setPixelsPerSecond] = useState(25); // zoom factor
  const rulerRef = useRef<HTMLDivElement>(null);
  const trackContainerRef = useRef<HTMLDivElement>(null);

  // Transition popover state
  const [activeTransitionIndex, setActiveTransitionIndex] = useState<number | null>(null);
  const [tempTransType, setTempTransType] = useState<TransitionType>('none');
  const [tempTransDur, setTempTransDur] = useState<number>(1.0);

  // Calculate coordinates using our math helper
  const { calculatedClips, adjustedTransitions, totalDuration } = calculateTimeline(clips, transitions);

  // Dragging the global playhead (scrubbing)
  const [isScrubbing, setIsScrubbing] = useState(false);

  const handleRulerMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!rulerRef.current) return;
    setIsScrubbing(true);
    seekToX(e.clientX);
  };

  const seekToX = (clientX: number) => {
    if (!rulerRef.current) return;
    const rect = rulerRef.current.getBoundingClientRect();
    const clickX = clientX - rect.left + rulerRef.current.scrollLeft;
    const seekTime = Math.max(0, Math.min(totalDuration, clickX / pixelsPerSecond));
    onSeek(seekTime);
  };

  // Drag-to-Trim state
  const [trimmingClip, setTrimmingClip] = useState<{
    clip: TimelineClip;
    type: 'start' | 'end';
    startX: number;
    initialVal: number;
  } | null>(null);

  const handleTrimMouseDown = (
    e: React.MouseEvent,
    clip: TimelineClip,
    type: 'start' | 'end'
  ) => {
    e.stopPropagation(); // prevent selecting clip
    setTrimmingClip({
      clip,
      type,
      startX: e.clientX,
      initialVal: type === 'start' ? clip.trimStart : clip.trimEnd,
    });
  };

  useEffect(() => {
    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (isScrubbing) {
        seekToX(e.clientX);
      } else if (trimmingClip) {
        const deltaX = e.clientX - trimmingClip.startX;
        const deltaSeconds = deltaX / pixelsPerSecond * trimmingClip.clip.speed;

        if (trimmingClip.type === 'start') {
          // trimStart must be between 0 and trimEnd - 0.1
          const newVal = Math.max(
            0,
            Math.min(
              trimmingClip.initialVal + deltaSeconds,
              trimmingClip.clip.trimEnd - 0.1
            )
          );
          onUpdateClip({
            ...trimmingClip.clip,
            trimStart: Number(newVal.toFixed(2)),
          });
        } else {
          // trimEnd must be between trimStart + 0.1 and originalDuration
          const newVal = Math.max(
            trimmingClip.clip.trimStart + 0.1,
            Math.min(
              trimmingClip.initialVal + deltaSeconds,
              trimmingClip.clip.originalDuration
            )
          );
          onUpdateClip({
            ...trimmingClip.clip,
            trimEnd: Number(newVal.toFixed(2)),
          });
        }
      }
    };

    const handleGlobalMouseUp = () => {
      setIsScrubbing(false);
      setTrimmingClip(null);
    };

    if (isScrubbing || trimmingClip) {
      window.addEventListener('mousemove', handleGlobalMouseMove);
      window.addEventListener('mouseup', handleGlobalMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleGlobalMouseMove);
      window.removeEventListener('mouseup', handleGlobalMouseUp);
    };
  }, [isScrubbing, trimmingClip, pixelsPerSecond]);

  // Open popover to configure a transition
  const openTransitionPopover = (index: number, trans: Transition) => {
    setActiveTransitionIndex(index);
    setTempTransType(trans.type);
    setTempTransDur(trans.duration);
  };

  const saveTransition = () => {
    if (activeTransitionIndex !== null) {
      onUpdateTransition(activeTransitionIndex, {
        type: tempTransType,
        duration: tempTransDur,
      });
      setActiveTransitionIndex(null);
    }
  };

  // Generate visual ticks for the timeline ruler
  const renderRulerTicks = () => {
    const ticks = [];
    const step = pixelsPerSecond >= 30 ? 1 : 2; // tick every 1s or 2s
    const length = Math.ceil(Math.max(30, totalDuration + 5));

    for (let s = 0; s <= length; s += step) {
      const x = s * pixelsPerSecond;
      ticks.push(
        <div key={s} className="absolute top-0 bottom-0 border-l border-gray-600/50" style={{ left: x }}>
          <span className="absolute top-1 left-1.5 text-[9px] font-mono text-gray-400 select-none">
            {s}s
          </span>
        </div>
      );
    }
    return ticks;
  };

  const shiftClip = (index: number, direction: 'left' | 'right') => {
    if (direction === 'left' && index > 0) {
      onReorderClips(index, index - 1);
    } else if (direction === 'right' && index < clips.length - 1) {
      onReorderClips(index, index + 1);
    }
  };

  return (
    <div id="timeline-container" className="flex flex-col h-full bg-[#0a0a0c] p-3 text-gray-400">
      {/* Zoom and Playback Meta Toolbar */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-3">
          <span className="text-[10px] uppercase tracking-widest font-bold text-gray-500">
            Timeline
          </span>
          <div className="text-[11px] bg-white/5 border border-white/5 px-2.5 py-1 rounded text-indigo-400 font-mono">
            Playhead: <span className="text-gray-100">{formatTimecode(currentTime)}</span> / {formatTimecode(totalDuration)}
          </div>
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-2">
          <button
            id="zoom-out-btn"
            onClick={() => setPixelsPerSecond((p) => Math.max(5, p - 5))}
            className="p-1 bg-white/5 hover:bg-white/10 border border-white/5 rounded text-gray-400 hover:text-white transition cursor-pointer"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <input
            id="timeline-zoom-slider"
            type="range"
            min={5}
            max={80}
            step={2}
            value={pixelsPerSecond}
            onChange={(e) => setPixelsPerSecond(parseInt(e.target.value))}
            className="w-24 h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-indigo-500"
          />
          <button
            id="zoom-in-btn"
            onClick={() => setPixelsPerSecond((p) => Math.min(100, p + 5))}
            className="p-1 bg-white/5 hover:bg-white/10 border border-white/5 rounded text-gray-400 hover:text-white transition cursor-pointer"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Interactive Ruler & Multi-Track Workspace */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden border border-white/5 rounded-lg relative bg-[#15151a]">
        <div
          ref={rulerRef}
          className="relative h-full"
          style={{ width: `${Math.max(1000, totalDuration * pixelsPerSecond + 150)}px` }}
        >
          {/* 1. Timecode Ruler */}
          <div
            id="timecode-ruler"
            onMouseDown={handleRulerMouseDown}
            className="h-7 border-b border-white/5 bg-[#0d0d12] cursor-ew-resize relative overflow-hidden"
          >
            {renderRulerTicks()}
          </div>

          {/* 2. Red Playhead Indicator */}
          <div
            id="timeline-playhead"
            className="absolute top-0 bottom-0 w-[2px] bg-indigo-500 z-50 pointer-events-none shadow-[0_0_8px_rgba(99,102,241,0.8)]"
            style={{ left: currentTime * pixelsPerSecond }}
          >
            <div className="w-3 h-3 bg-indigo-500 rotate-45 absolute -top-1.5 -left-[5px] rounded-sm shadow-[0_0_6px_rgba(99,102,241,0.9)]" />
          </div>

          {/* 3. Clip Tracks Wrapper */}
          <div
            ref={trackContainerRef}
            className="relative h-[110px] bg-[#0a0a0c] pt-4 px-1 select-none"
          >
            {clips.length === 0 ? (
              <div className="absolute inset-0 flex items-center justify-center text-xs text-gray-600 uppercase tracking-widest font-semibold italic">
                Timeline is empty. Please add video clips above!
              </div>
            ) : (
              <div className="relative h-16 flex items-center">
                {calculatedClips.map(({ clip, index, activeDuration, timelineStart }) => {
                  const clipWidth = activeDuration * pixelsPerSecond;
                  const isSelected = clip.id === selectedClipId;

                  return (
                    <div
                      key={clip.id}
                      id={`timeline-clip-node-${clip.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectClip(clip.id);
                      }}
                      className={`absolute h-14 rounded-lg flex flex-col justify-between p-1.5 border group transition-all duration-150 cursor-pointer ${
                        isSelected
                          ? 'bg-gradient-to-br from-indigo-950/60 to-[#0f0f15] border-indigo-500 ring-2 ring-indigo-500/20 shadow-lg shadow-indigo-950/50'
                          : 'bg-white/5 border-white/5 hover:bg-white/10'
                      }`}
                      style={{
                        left: `${timelineStart * pixelsPerSecond}px`,
                        width: `${clipWidth}px`,
                      }}
                    >
                      {/* Left Trim Handle */}
                      <div
                        id={`trim-handle-left-${clip.id}`}
                        onMouseDown={(e) => handleTrimMouseDown(e, clip, 'start')}
                        className="absolute left-0 top-0 bottom-0 w-2.5 bg-indigo-500/20 hover:bg-indigo-500 hover:w-3 cursor-col-resize rounded-l-lg transition-all border-r border-indigo-400/30 flex items-center justify-center"
                        title="Drag to Trim Start"
                      >
                        <div className="w-[1px] h-3 bg-white/40" />
                      </div>

                      {/* Right Trim Handle */}
                      <div
                        id={`trim-handle-right-${clip.id}`}
                        onMouseDown={(e) => handleTrimMouseDown(e, clip, 'end')}
                        className="absolute right-0 top-0 bottom-0 w-2.5 bg-indigo-500/20 hover:bg-indigo-500 hover:w-3 cursor-col-resize rounded-r-lg transition-all border-l border-indigo-400/30 flex items-center justify-center"
                        title="Drag to Trim End"
                      >
                        <div className="w-[1px] h-3 bg-white/40" />
                      </div>

                      {/* Clip Name and Speed tag */}
                      <div className="px-1.5 flex justify-between items-start w-full gap-2 overflow-hidden">
                        <span className="text-[11px] font-semibold text-gray-200 truncate group-hover:text-white">
                          {clip.name}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {clip.speed !== 1.0 && (
                            <span className="text-[8px] bg-indigo-500/20 px-1 py-0.2 rounded text-indigo-300 border border-indigo-500/20 font-mono">
                              {clip.speed}x
                            </span>
                          )}
                          <span className="text-[9px] text-gray-500 font-mono">
                            {activeDuration.toFixed(1)}s
                          </span>
                        </div>
                      </div>

                      {/* Quick Shift Ordering & Action buttons */}
                      <div className="px-1.5 flex items-center justify-between w-full">
                        <div className="flex gap-0.5">
                          <button
                            id={`shift-left-${clip.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              shiftClip(index, 'left');
                            }}
                            disabled={index === 0}
                            className="p-0.5 bg-white/5 border border-white/5 hover:bg-indigo-600 disabled:opacity-20 text-gray-400 hover:text-white rounded transition cursor-pointer"
                            title="Shift Left"
                          >
                            <ChevronLeft className="w-3 h-3" />
                          </button>
                          <button
                            id={`shift-right-${clip.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              shiftClip(index, 'right');
                            }}
                            disabled={index === clips.length - 1}
                            className="p-0.5 bg-white/5 border border-white/5 hover:bg-indigo-600 disabled:opacity-20 text-gray-400 hover:text-white rounded transition cursor-pointer"
                            title="Shift Right"
                          >
                            <ChevronRight className="w-3 h-3" />
                          </button>
                        </div>
                        <span className="text-[9px] text-gray-500 font-mono">
                          In: {clip.trimStart.toFixed(1)}s Out: {clip.trimEnd.toFixed(1)}s
                        </span>
                      </div>
                    </div>
                  );
                })}

                {/* 4. Transitions Slots Overlays */}
                {adjustedTransitions.map((trans, i) => {
                  const clipA = calculatedClips[i];
                  const clipB = calculatedClips[i + 1];
                  if (!clipA || !clipB) return null;

                  // The transition slot is centered at the overlap start
                  const transitionWidth = (trans.duration || 0) * pixelsPerSecond;
                  const leftPos = (clipA.timelineEnd - (trans.duration || 0)) * pixelsPerSecond;

                  const hasTransition = trans.type !== 'none';

                  return (
                    <div
                      key={`trans-${i}`}
                      id={`trans-slot-${i}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        openTransitionPopover(i, transitions[i]);
                      }}
                      className={`absolute h-7 flex items-center justify-center rounded border text-[10px] font-semibold cursor-pointer z-40 transition-all ${
                        hasTransition
                          ? 'bg-indigo-600 hover:bg-indigo-500 border-indigo-400 text-white shadow-[0_0_8px_rgba(99,102,241,0.4)]'
                          : 'bg-white/5 hover:bg-white/10 border-white/5 text-gray-400 hover:text-gray-200'
                      }`}
                      style={{
                        left: `${leftPos}px`,
                        width: `${Math.max(35, transitionWidth)}px`,
                        top: '12%',
                        transform: 'translateY(-50%)',
                      }}
                      title={hasTransition ? `${trans.type.toUpperCase()} Transition (${trans.duration}s)` : 'Add Smooth Transition'}
                    >
                      {hasTransition ? (
                        <div className="flex items-center gap-0.5 truncate px-1">
                          <Sparkles className="w-2.5 h-2.5" />
                          <span className="text-[9px] uppercase font-mono">{trans.type.split('-')[0]}</span>
                        </div>
                      ) : (
                        <span>+</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Transition Selector Overlay Popover */}
      {activeTransitionIndex !== null && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-[100] p-4">
          <div
            id="transition-popover-box"
            className="bg-[#0f0f12] border border-white/5 p-5 rounded-lg max-w-sm w-full shadow-2xl text-gray-400 space-y-4"
          >
            <div className="flex items-center gap-2 border-b border-white/5 pb-2.5">
              <Sparkles className="w-5 h-5 text-indigo-400" />
              <h3 className="text-sm font-semibold text-white uppercase tracking-wider">
                Transition #{activeTransitionIndex + 1}
              </h3>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[10px] uppercase tracking-widest font-bold text-gray-500 block mb-1">Style</label>
                <select
                  id="popover-transition-type"
                  value={tempTransType}
                  onChange={(e) => setTempTransType(e.target.value as TransitionType)}
                  className="w-full bg-white/5 border border-white/5 rounded px-3 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                >
                  <option value="none">None (Jump Cut)</option>
                  <option value="fade">Cross Dissolve (Fade)</option>
                  <option value="wipe-left">Wipe (Left to Right)</option>
                  <option value="wipe-down">Wipe (Top to Bottom)</option>
                  <option value="slide-left">Slide Left</option>
                  <option value="zoom">Zoom Cross</option>
                  <option value="blur">Blur Transition</option>
                  <option value="flash-white">Flash White</option>
                  <option value="flash-black">Flash Black</option>
                </select>
              </div>

              {tempTransType !== 'none' && (
                <div>
                  <label className="text-[10px] uppercase tracking-widest font-bold text-gray-500 block mb-1">
                    Duration: <span className="font-mono text-indigo-400">{tempTransDur.toFixed(1)}s</span>
                  </label>
                  <input
                    id="popover-transition-duration"
                    type="range"
                    min={0.2}
                    max={3.0}
                    step={0.1}
                    value={tempTransDur}
                    onChange={(e) => setTempTransDur(parseFloat(e.target.value))}
                    className="w-full h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-indigo-400"
                  />
                  <div className="text-[9px] text-gray-500 mt-1">
                    Capped automatically to not exceed 45% of neighboring clip durations.
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/5">
              <button
                id="popover-cancel"
                onClick={() => setActiveTransitionIndex(null)}
                className="px-3.5 py-1.5 bg-white/5 hover:bg-white/10 border border-white/5 text-xs rounded transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                id="popover-save"
                onClick={saveTransition}
                className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-xs text-white rounded font-medium transition cursor-pointer"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
