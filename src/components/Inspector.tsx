/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { TimelineClip } from '../types';
import { Sliders, Trash2, Volume2, Gauge, Scissors, HelpCircle } from 'lucide-react';

interface InspectorProps {
  selectedClip: TimelineClip | null;
  onUpdateClip: (updated: TimelineClip) => void;
  onDeleteClip: (id: string) => void;
}

export default function Inspector({ selectedClip, onUpdateClip, onDeleteClip }: InspectorProps) {
  if (!selectedClip) {
    return (
      <div id="inspector-empty" className="flex flex-col h-full bg-[#0f0f12] p-4 text-center justify-center text-gray-500">
        <Sliders className="w-8 h-8 mx-auto mb-3 text-gray-700" />
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest">No Selection</p>
        <p className="text-[10px] text-gray-500 mt-2.5 max-w-[200px] mx-auto leading-relaxed">
          Select a clip in the timeline below to customize its parameters, volume, and playback speed.
        </p>
      </div>
    );
  }

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdateClip({
      ...selectedClip,
      name: e.target.value,
    });
  };

  const handleTrimStartChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    // Ensure trimStart is never closer than 0.1s to trimEnd
    const safeStart = Math.min(val, selectedClip.trimEnd - 0.1);
    onUpdateClip({
      ...selectedClip,
      trimStart: Number(safeStart.toFixed(2)),
    });
  };

  const handleTrimEndChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    // Ensure trimEnd is never closer than 0.1s to trimStart
    const safeEnd = Math.max(val, selectedClip.trimStart + 0.1);
    onUpdateClip({
      ...selectedClip,
      trimEnd: Number(safeEnd.toFixed(2)),
    });
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value) / 100;
    onUpdateClip({
      ...selectedClip,
      volume: Number(val.toFixed(2)),
    });
  };

  const handleSpeedChange = (val: number) => {
    onUpdateClip({
      ...selectedClip,
      speed: val,
    });
  };

  const durationText = (selectedClip.trimEnd - selectedClip.trimStart).toFixed(2);
  const activeTimelineDur = ((selectedClip.trimEnd - selectedClip.trimStart) / selectedClip.speed).toFixed(2);

  return (
    <div id="clip-inspector-container" className="flex flex-col h-full bg-[#0f0f12] p-4 text-gray-400">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-indigo-400" />
          <h2 className="text-[10px] uppercase tracking-widest font-bold text-gray-500">Properties</h2>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto space-y-5 pr-1 scrollbar-thin">
        {/* Name / Title */}
        <div className="space-y-1.5">
          <label className="text-[10px] uppercase tracking-widest font-bold text-gray-500 block mb-1">Clip Title</label>
          <input
            id="inspector-clip-name"
            type="text"
            value={selectedClip.name}
            onChange={handleNameChange}
            className="w-full bg-white/5 border border-white/5 focus:border-indigo-500/50 rounded px-3 py-1.5 text-xs text-white outline-none transition"
            placeholder="Clip Name"
          />
        </div>

        {/* Trim Controls */}
        <div className="space-y-3 bg-white/5 p-3 rounded-lg border border-white/5">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest font-bold text-indigo-400">
            <Scissors className="w-3.5 h-3.5" />
            <span>Trim Clip Range</span>
          </div>

          <div className="space-y-3.5">
            {/* Trim Start */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] text-gray-500">
                <span>In-Point</span>
                <span className="font-mono text-gray-300">{selectedClip.trimStart.toFixed(2)}s</span>
              </div>
              <input
                id="trim-start-range"
                type="range"
                min={0}
                max={selectedClip.originalDuration}
                step={0.05}
                value={selectedClip.trimStart}
                onChange={handleTrimStartChange}
                className="w-full h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-indigo-500"
              />
            </div>

            {/* Trim End */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] text-gray-500">
                <span>Out-Point</span>
                <span className="font-mono text-gray-300">{selectedClip.trimEnd.toFixed(2)}s / {selectedClip.originalDuration.toFixed(2)}s</span>
              </div>
              <input
                id="trim-end-range"
                type="range"
                min={0}
                max={selectedClip.originalDuration}
                step={0.05}
                value={selectedClip.trimEnd}
                onChange={handleTrimEndChange}
                className="w-full h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-indigo-500"
              />
            </div>
          </div>

          <div className="border-t border-white/5 mt-2 pt-2 grid grid-cols-2 gap-1 text-[10px] text-gray-500">
            <div>Trimmed Length:</div>
            <div className="text-right font-mono text-gray-300">{durationText}s</div>
          </div>
        </div>

        {/* Audio Volume Controls */}
        <div className="space-y-3 bg-white/5 p-3 rounded-lg border border-white/5">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest font-bold text-indigo-400">
            <Volume2 className="w-3.5 h-3.5" />
            <span>Audio Volume</span>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[10px] text-gray-500">
              <span>Gain</span>
              <span className="font-mono text-gray-300">{Math.round(selectedClip.volume * 100)}%</span>
            </div>
            <input
              id="volume-range"
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(selectedClip.volume * 100)}
              onChange={handleVolumeChange}
              className="w-full h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-indigo-500"
            />
          </div>
        </div>

        {/* Playback Speed Controls */}
        <div className="space-y-3 bg-white/5 p-3 rounded-lg border border-white/5">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest font-bold text-indigo-400">
            <Gauge className="w-3.5 h-3.5" />
            <span>Playback Speed</span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {[0.5, 1.0, 1.5, 2.0].map((spd) => (
              <button
                key={spd}
                id={`speed-btn-${spd}`}
                onClick={() => handleSpeedChange(spd)}
                className={`py-1 rounded text-[10px] font-mono border transition cursor-pointer ${
                  selectedClip.speed === spd
                    ? 'bg-indigo-600 border-indigo-500 text-white font-semibold shadow-lg shadow-indigo-900/20'
                    : 'bg-white/5 border-white/5 text-gray-400 hover:text-white hover:bg-white/10'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>

          <div className="border-t border-white/5 mt-2 pt-2 grid grid-cols-2 gap-1 text-[10px] text-gray-500">
            <div>Active Timeline Span:</div>
            <div className="text-right font-mono text-gray-300">{activeTimelineDur}s</div>
          </div>
        </div>

        {/* Info panel */}
        <div className="text-[10px] text-gray-500 leading-relaxed bg-white/5 p-2.5 rounded border border-white/5 flex flex-col gap-1">
          <div className="font-bold text-gray-400 uppercase tracking-widest mb-0.5">Diagnostics:</div>
          <div>• Original: {selectedClip.originalDuration.toFixed(2)}s</div>
          <div>• Trimmed: {durationText}s</div>
          <div>• Real Timeline Span: {activeTimelineDur}s</div>
          <div className="text-indigo-400/80 mt-1">
            Note: Increasing the speed decreases its timeline length, while decreasing speed stretches it out!
          </div>
        </div>
      </div>

      {/* Delete Button */}
      <div className="pt-3 mt-auto border-t border-white/5">
        <button
          id="delete-clip-button"
          onClick={() => onDeleteClip(selectedClip.id)}
          className="w-full flex items-center justify-center gap-2 py-2 bg-red-950/40 hover:bg-red-900 border border-red-900/50 text-red-300 hover:text-white rounded text-xs font-semibold uppercase tracking-wider transition cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
          Remove Clip
        </button>
      </div>
    </div>
  );
}
