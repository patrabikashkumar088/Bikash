/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState, useEffect } from 'react';
import { TimelineClip, Transition, CalculatedClip, TransitionType } from '../types';
import { calculateTimeline, formatTimecode } from '../utils';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Maximize,
  Download,
  Loader,
  SkipBack,
  SkipForward,
  Sparkles
} from 'lucide-react';

interface VideoPlayerProps {
  clips: TimelineClip[];
  transitions: Transition[];
  currentTime: number;
  onTimeUpdate: (seconds: number) => void;
  isPlaying: boolean;
  onPlayPause: (playing: boolean) => void;
  selectedClipId: string | null;
}

export default function VideoPlayer({
  clips,
  transitions,
  currentTime,
  onTimeUpdate,
  isPlaying,
  onPlayPause,
  selectedClipId,
}: VideoPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRefs = useRef<{ [key: string]: HTMLVideoElement | null }>({});

  const [masterVolume, setMasterVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [isLooping, setIsLooping] = useState(false);
  const [resolution, setResolution] = useState<'720' | '1080'>('720');
  const [buffering, setBuffering] = useState(false);

  // Export state
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);

  // Calculate timeline details
  const { calculatedClips, adjustedTransitions, totalDuration } = calculateTimeline(clips, transitions);

  // Synchronize state and drive playback via loop
  const requestRef = useRef<number | null>(null);
  const previousTimeRef = useRef<number | null>(null);

  // Playhead step logic
  useEffect(() => {
    if (isPlaying && !isExporting) {
      const updatePlayhead = (now: number) => {
        if (previousTimeRef.current !== null) {
          const delta = (now - previousTimeRef.current) / 1000;
          let nextTime = currentTime + delta;

          if (nextTime >= totalDuration) {
            if (isLooping) {
              nextTime = 0;
            } else {
              nextTime = totalDuration;
              onPlayPause(false);
            }
          }
          onTimeUpdate(nextTime);
        }
        previousTimeRef.current = now;
        requestRef.current = requestAnimationFrame(updatePlayhead);
      };
      previousTimeRef.current = performance.now();
      requestRef.current = requestAnimationFrame(updatePlayhead);
    } else {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
      previousTimeRef.current = null;
    }

    return () => {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    };
  }, [isPlaying, currentTime, totalDuration, isLooping, isExporting]);

  // Main Canvas Render Loop - redraws whenever playhead, clips, or transitions change
  useEffect(() => {
    drawFrame();
  }, [currentTime, clips, transitions, masterVolume, isMuted, resolution]);

  const drawFrame = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set resolution width/height dynamically
    const width = resolution === '1080' ? 1920 : 1280;
    const height = resolution === '1080' ? 1080 : 720;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    // Determine active clips at the current playhead 't'
    const t = currentTime;

    // Find all clips active at 't'
    const active = calculatedClips.filter(
      (c) => t >= c.timelineStart && t <= c.timelineEnd
    );

    // Filter out potential non-loaded clips
    let checkBuffering = false;

    if (active.length === 0) {
      // Draw standard black frame
      ctx.fillStyle = '#0a0a0f';
      ctx.fillRect(0, 0, width, height);

      // Draw custom visual helper guide on Canvas when empty
      ctx.fillStyle = '#ffffff30';
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(clips.length === 0 ? 'No clips in timeline. Add clips to start editing.' : 'End of timeline', width / 2, height / 2);

      // Pause all video clips
      (Object.values(videoRefs.current) as (HTMLVideoElement | null)[]).forEach((v) => {
        if (v && !v.paused) v.pause();
      });
      return;
    }

    // Pause any non-active clips
    const activeIds = active.map((a) => a.clip.id);
    Object.keys(videoRefs.current).forEach((id) => {
      if (!activeIds.includes(id)) {
        const v = videoRefs.current[id];
        if (v && !v.paused) {
          v.pause();
          v.volume = 0;
        }
      }
    });

    if (active.length === 1) {
      // EXACTLY ONE ACTIVE CLIP
      const c = active[0];
      const vid = videoRefs.current[c.clip.id];

      if (vid) {
        if (vid.readyState < 2) {
          checkBuffering = true;
        }

        const localTime = c.clip.trimStart + (t - c.timelineStart) * c.clip.speed;

        // Set volume and speed
        vid.playbackRate = c.clip.speed;
        const targetVol = c.clip.volume * masterVolume * (isMuted ? 0 : 1);

        if (isPlaying && !isExporting) {
          vid.volume = targetVol;
          if (vid.paused) vid.play().catch(() => {});
          // Sync if drift is > 0.15s
          if (Math.abs(vid.currentTime - localTime) > 0.15) {
            vid.currentTime = localTime;
          }
        } else {
          if (!vid.paused) vid.pause();
          vid.currentTime = localTime;
          vid.volume = 0;
        }

        // Draw video frame to Canvas
        ctx.drawImage(vid, 0, 0, width, height);
      }
    } else if (active.length >= 2) {
      // TWO ACTIVE CLIPS -> WE ARE IN A TRANSITION REGION
      const clipA = active[0];
      const clipB = active[1];

      const vidA = videoRefs.current[clipA.clip.id];
      const vidB = videoRefs.current[clipB.clip.id];

      const transIndex = clipA.index;
      const trans = adjustedTransitions[transIndex] || { type: 'none', duration: 0 };

      if (vidA && vidB) {
        if (vidA.readyState < 2 || vidB.readyState < 2) {
          checkBuffering = true;
        }

        const transStart = clipA.timelineEnd - trans.duration;
        const progress = trans.duration > 0 ? (t - transStart) / trans.duration : 1;

        const locA = clipA.clip.trimStart + (t - clipA.timelineStart) * clipA.clip.speed;
        const locB = clipB.clip.trimStart + (t - clipB.timelineStart) * clipB.clip.speed;

        // Drive playback & volumes
        if (isPlaying && !isExporting) {
          vidA.playbackRate = clipA.clip.speed;
          vidB.playbackRate = clipB.clip.speed;

          vidA.volume = clipA.clip.volume * (1 - progress) * masterVolume * (isMuted ? 0 : 1);
          vidB.volume = clipB.clip.volume * progress * masterVolume * (isMuted ? 0 : 1);

          if (vidA.paused) vidA.play().catch(() => {});
          if (vidB.paused) vidB.play().catch(() => {});

          if (Math.abs(vidA.currentTime - locA) > 0.15) vidA.currentTime = locA;
          if (Math.abs(vidB.currentTime - locB) > 0.15) vidB.currentTime = locB;
        } else {
          if (!vidA.paused) vidA.pause();
          if (!vidB.paused) vidB.pause();
          vidA.currentTime = locA;
          vidB.currentTime = locB;
          vidA.volume = 0;
          vidB.volume = 0;
        }

        // Apply transition effect when drawing to Canvas
        renderTransition(ctx, vidA, vidB, trans.type, progress, width, height);
      }
    }

    setBuffering(checkBuffering);
  };

  // Render transitions on the Canvas
  const renderTransition = (
    ctx: CanvasRenderingContext2D,
    vidA: HTMLVideoElement,
    vidB: HTMLVideoElement,
    type: TransitionType,
    p: number,
    w: number,
    h: number
  ) => {
    switch (type) {
      case 'fade':
        ctx.drawImage(vidA, 0, 0, w, h);
        ctx.save();
        ctx.globalAlpha = p;
        ctx.drawImage(vidB, 0, 0, w, h);
        ctx.restore();
        break;

      case 'wipe-left':
        ctx.drawImage(vidA, 0, 0, w, h);
        ctx.save();
        ctx.beginPath();
        ctx.rect(w * (1 - p), 0, w * p, h);
        ctx.clip();
        ctx.drawImage(vidB, 0, 0, w, h);
        ctx.restore();
        break;

      case 'wipe-down':
        ctx.drawImage(vidA, 0, 0, w, h);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, w, h * p);
        ctx.clip();
        ctx.drawImage(vidB, 0, 0, w, h);
        ctx.restore();
        break;

      case 'slide-left':
        ctx.drawImage(vidA, -w * p, 0, w, h);
        ctx.drawImage(vidB, w * (1 - p), 0, w, h);
        break;

      case 'zoom':
        ctx.drawImage(vidA, 0, 0, w, h);
        ctx.save();
        ctx.globalAlpha = p;
        ctx.translate(w / 2, h / 2);
        ctx.scale(p, p);
        ctx.drawImage(vidB, -w / 2, -h / 2, w, h);
        ctx.restore();
        break;

      case 'blur':
        ctx.save();
        if (p <= 0.5) {
          const blurAmt = p * 2 * 12;
          ctx.filter = `blur(${blurAmt}px)`;
          ctx.drawImage(vidA, 0, 0, w, h);
        } else {
          const blurAmt = (1 - p) * 2 * 12;
          ctx.filter = `blur(${blurAmt}px)`;
          ctx.drawImage(vidB, 0, 0, w, h);
        }
        ctx.restore();
        break;

      case 'flash-white':
        ctx.save();
        if (p <= 0.5) {
          ctx.drawImage(vidA, 0, 0, w, h);
          ctx.fillStyle = `rgba(255, 255, 255, ${p * 2})`;
        } else {
          ctx.drawImage(vidB, 0, 0, w, h);
          ctx.fillStyle = `rgba(255, 255, 255, ${(1 - p) * 2})`;
        }
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
        break;

      case 'flash-black':
        ctx.save();
        if (p <= 0.5) {
          ctx.drawImage(vidA, 0, 0, w, h);
          ctx.fillStyle = `rgba(0, 0, 0, ${p * 2})`;
        } else {
          ctx.drawImage(vidB, 0, 0, w, h);
          ctx.fillStyle = `rgba(0, 0, 0, ${(1 - p) * 2})`;
        }
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
        break;

      default:
        // 'none' or fallback
        if (p < 0.5) {
          ctx.drawImage(vidA, 0, 0, w, h);
        } else {
          ctx.drawImage(vidB, 0, 0, w, h);
        }
        break;
    }
  };

  // Skip step helpers
  const handleSkipBack = () => {
    onTimeUpdate(Math.max(0, currentTime - 2));
  };

  const handleSkipForward = () => {
    onTimeUpdate(Math.min(totalDuration, currentTime + 2));
  };

  const handleReset = () => {
    onTimeUpdate(0);
    onPlayPause(false);
  };

  // Full High-Fidelity Render & Export Recording Engine
  const exportEditedVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas || clips.length === 0) return;

    // Pause active preview
    onPlayPause(false);
    setIsExporting(true);
    setExportProgress(0);

    // Setup media stream capture from Canvas
    const stream = canvas.captureStream(30); // 30 FPS Capture
    const chunks: Blob[] = [];

    let mediaRecorder: MediaRecorder;
    try {
      mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'video/webm;codecs=vp8',
      });
    } catch (e) {
      // Fallback
      mediaRecorder = new MediaRecorder(stream);
    }

    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        chunks.push(e.data);
      }
    };

    mediaRecorder.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `video_edit_${Date.now()}.webm`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setIsExporting(false);
    };

    // Pre-seek all videos to 0
    (Object.values(videoRefs.current) as (HTMLVideoElement | null)[]).forEach((v) => {
      if (v) {
        v.currentTime = 0;
        v.pause();
      }
    });

    mediaRecorder.start();

    // Export frame-by-frame seeking to ensure absolute perfect frame timing in render
    const frameRate = 30;
    const duration = totalDuration;
    const totalFrames = Math.ceil(duration * frameRate);
    let frame = 0;

    const renderNextFrame = async () => {
      if (frame > totalFrames) {
        mediaRecorder.stop();
        return;
      }

      const t = frame / frameRate;
      onTimeUpdate(t);

      // Force draw onto Canvas
      drawFrame();

      // Small seek-settle buffer to let underlying video decoder render
      await new Promise((resolve) => setTimeout(resolve, 120));

      setExportProgress(Math.min(100, Math.round((frame / totalFrames) * 100)));
      frame++;
      requestAnimationFrame(renderNextFrame);
    };

    // Start frame sequence
    renderNextFrame();
  };

  return (
    <div id="video-previewer-panel" className="flex flex-col bg-[#050507] h-full p-4 relative justify-between">
      {/* Hidden Buffer Containers of raw videos */}
      <div id="video-prebuffer-dock" className="hidden">
        {clips.map((clip) => (
          <video
            key={clip.id}
            ref={(el) => {
              videoRefs.current[clip.id] = el;
            }}
            src={clip.videoUrl}
            preload="auto"
            crossOrigin="anonymous"
            loop={false}
            muted={isMuted}
            style={{ display: 'none' }}
          />
        ))}
      </div>

      {/* Top Header Controls bar */}
      <div className="flex items-center justify-between mb-3 bg-white/5 p-2 rounded-lg border border-white/5">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-indigo-400" />
          <span className="text-[10px] uppercase tracking-widest font-bold text-gray-500">Monitor</span>
        </div>

        {/* Quality selector and Export button */}
        <div className="flex items-center gap-2">
          <select
            id="resolution-select"
            value={resolution}
            onChange={(e) => setResolution(e.target.value as '720' | '1080')}
            className="bg-[#0f0f12] text-[11px] font-semibold text-gray-300 border border-white/5 rounded px-2.5 py-1 outline-none focus:border-indigo-500 cursor-pointer"
          >
            <option value="720">Preview 720p</option>
            <option value="1080">Output 1080p</option>
          </select>

          <button
            id="export-action-button"
            onClick={exportEditedVideo}
            disabled={clips.length === 0 || isExporting}
            className="flex items-center gap-1.5 px-3 py-1 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-950 disabled:text-gray-400 text-xs font-bold uppercase tracking-wider text-white rounded transition shadow-lg shadow-indigo-950/20 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            EXPORT
          </button>
        </div>
      </div>

      {/* Center Main Screen (16:9 Canvas Viewport) */}
      <div className="relative flex-1 flex items-center justify-center bg-black/40 rounded-xl overflow-hidden border border-white/5 max-h-[460px] aspect-video mx-auto w-full">
        <canvas
          ref={canvasRef}
          className="w-full h-full object-contain max-h-[440px]"
        />

        {/* Dynamic Loading / Buffering Spinner */}
        {buffering && !isExporting && (
          <div className="absolute inset-0 bg-black/60 flex items-center justify-center backdrop-blur-xs z-30">
            <div className="flex flex-col items-center gap-2">
              <Loader className="w-8 h-8 text-indigo-400 animate-spin" />
              <span className="text-xs font-semibold text-gray-300 uppercase tracking-widest">Caching high-quality frames...</span>
            </div>
          </div>
        )}

        {/* Export Render Overlaid Progress Screen */}
        {isExporting && (
          <div className="absolute inset-0 bg-[#0f0f13]/95 flex items-center justify-center backdrop-blur-md z-[60] p-6 text-center">
            <div className="max-w-sm w-full space-y-4">
              <Loader className="w-10 h-10 text-indigo-400 animate-spin mx-auto" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-white uppercase tracking-wider">Rendering Canvas Timeline</h3>
                <p className="text-[11px] text-gray-400 leading-relaxed">
                  Stitching {clips.length} clips and baking custom transition sweeps...
                </p>
              </div>

              {/* Progress bar */}
              <div className="space-y-1.5">
                <div className="w-full bg-white/5 rounded-full h-2 overflow-hidden border border-white/5">
                  <div
                    className="bg-indigo-500 h-full rounded-full transition-all duration-100"
                    style={{ width: `${exportProgress}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-indigo-400 font-mono">
                  <span>Progress</span>
                  <span>{exportProgress}%</span>
                </div>
              </div>

              <div className="text-[10px] text-gray-500 bg-white/5 p-2.5 rounded border border-white/5 leading-relaxed">
                Please leave this tab open! Once processing finishes, a high-quality <b>WebM video download</b> will start automatically.
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Main Viewport Transport Controls Bar */}
      <div className="bg-white/5 border border-white/5 mt-3.5 p-3 rounded-xl flex items-center justify-between">
        {/* Playhead Digital Meter */}
        <div className="text-xs text-gray-400 font-mono">
          <span className="text-indigo-400 font-bold">{formatTimecode(currentTime)}</span>
          <span className="text-gray-600"> / </span>
          <span>{formatTimecode(totalDuration)}</span>
        </div>

        {/* Playback Buttons */}
        <div className="flex items-center gap-3">
          <button
            id="transport-reset"
            onClick={handleReset}
            className="p-1.5 bg-white/5 hover:bg-white/10 border border-white/5 rounded text-gray-400 hover:text-white transition cursor-pointer"
            title="Go to Start"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            id="transport-skip-back"
            onClick={handleSkipBack}
            className="p-1.5 bg-white/5 hover:bg-white/10 border border-white/5 rounded text-gray-400 hover:text-white transition cursor-pointer"
            title="Step Back 2s"
          >
            <SkipBack className="w-4 h-4" />
          </button>

          <button
            id="transport-play-pause"
            onClick={() => onPlayPause(!isPlaying)}
            className="p-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full transition shadow-lg shadow-indigo-950 flex items-center justify-center cursor-pointer"
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 fill-white" />
            ) : (
              <Play className="w-5 h-5 fill-white translate-x-[1px]" />
            )}
          </button>

          <button
            id="transport-skip-forward"
            onClick={handleSkipForward}
            className="p-1.5 bg-white/5 hover:bg-white/10 border border-white/5 rounded text-gray-400 hover:text-white transition cursor-pointer"
            title="Step Forward 2s"
          >
            <SkipForward className="w-4 h-4" />
          </button>

          <button
            id="transport-loop-toggle"
            onClick={() => setIsLooping(!isLooping)}
            className={`px-2.5 py-1 text-[10px] uppercase font-bold tracking-wider rounded border transition cursor-pointer ${
              isLooping
                ? 'bg-indigo-950/40 border-indigo-700/50 text-indigo-300'
                : 'bg-transparent border-white/5 text-gray-500 hover:text-gray-300'
            }`}
            title="Toggle Looping Playback"
          >
            Loop
          </button>
        </div>

        {/* Volume slider */}
        <div className="flex items-center gap-2 text-gray-400">
          <button
            id="transport-volume-mute"
            onClick={() => setIsMuted(!isMuted)}
            className="hover:text-white transition cursor-pointer"
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted || masterVolume === 0 ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
          <input
            id="master-volume-slider"
            type="range"
            min={0}
            max={100}
            step={5}
            value={isMuted ? 0 : Math.round(masterVolume * 100)}
            onChange={(e) => {
              setMasterVolume(parseFloat(e.target.value) / 100);
              setIsMuted(false);
            }}
            className="w-16 h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-indigo-500"
          />
        </div>
      </div>
    </div>
  );
}
