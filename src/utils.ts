/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { TimelineClip, Transition, CalculatedClip } from './types';

/**
 * Calculates the exact timeline boundaries for each clip in the sequence,
 * accounting for overlaps created by transition durations.
 */
export function calculateTimeline(
  clips: TimelineClip[],
  transitions: Transition[]
): {
  calculatedClips: CalculatedClip[];
  adjustedTransitions: Transition[];
  totalDuration: number;
} {
  if (clips.length === 0) {
    return { calculatedClips: [], adjustedTransitions: [], totalDuration: 0 };
  }

  const adjustedTransitions: Transition[] = [];
  const calculatedClips: CalculatedClip[] = [];

  // Step 1: Pre-calculate the raw active duration for each clip (considering trim and speed)
  const rawActiveDurations = clips.map((clip) => {
    const rawDur = clip.trimEnd - clip.trimStart;
    return Math.max(0.1, rawDur) / clip.speed;
  });

  // Step 2: Validate and cap transitions
  for (let i = 0; i < clips.length - 1; i++) {
    const origTrans = transitions[i] || { type: 'none', duration: 1.0 };
    const maxDurA = rawActiveDurations[i];
    const maxDurB = rawActiveDurations[i + 1];

    // Transition should never exceed half of the duration of either neighboring clip to avoid overlap glitches
    const maxTransDuration = Math.min(maxDurA, maxDurB) * 0.45;
    let actualDuration = origTrans.duration;

    if (origTrans.type !== 'none' && actualDuration > maxTransDuration) {
      actualDuration = Number(maxTransDuration.toFixed(2));
    }

    adjustedTransitions.push({
      type: origTrans.type,
      duration: origTrans.type === 'none' ? 0 : actualDuration,
    });
  }

  // Step 3: Compute chronological start and end timeline times with transition overlaps
  let currentTimelineTime = 0;

  for (let i = 0; i < clips.length; i++) {
    const activeDuration = rawActiveDurations[i];
    const timelineStart = currentTimelineTime;
    const timelineEnd = timelineStart + activeDuration;

    calculatedClips.push({
      clip: clips[i],
      index: i,
      activeDuration,
      timelineStart,
      timelineEnd,
    });

    // For the next clip, we step back by the transition overlap duration if one exists
    if (i < clips.length - 1) {
      const nextTransition = adjustedTransitions[i];
      const overlap = nextTransition ? nextTransition.duration : 0;
      currentTimelineTime = timelineEnd - overlap;
    } else {
      currentTimelineTime = timelineEnd;
    }
  }

  return {
    calculatedClips,
    adjustedTransitions,
    totalDuration: currentTimelineTime,
  };
}

/**
 * Formats seconds into a professional timeline digital timecode format: MM:SS.CC
 */
export function formatTimecode(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '00:00.00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const hundredths = Math.floor((seconds % 1) * 100);

  const minStr = mins.toString().padStart(2, '0');
  const secStr = secs.toString().padStart(2, '0');
  const centStr = hundredths.toString().padStart(2, '0');

  return `${minStr}:${secStr}.${centStr}`;
}
