/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface TimelineClip {
  id: string;
  name: string;
  videoUrl: string;
  originalDuration: number;
  trimStart: number;
  trimEnd: number;
  volume: number; // 0 to 1
  speed: number;  // 0.5 to 2.0
  thumbnailUrl?: string; // Optional custom thumbnail
}

export type TransitionType =
  | 'none'
  | 'fade'
  | 'wipe-left'
  | 'wipe-down'
  | 'zoom'
  | 'slide-left'
  | 'blur'
  | 'flash-white'
  | 'flash-black';

export interface Transition {
  type: TransitionType;
  duration: number; // in seconds
}

export interface CalculatedClip {
  clip: TimelineClip;
  index: number;
  activeDuration: number; // (trimEnd - trimStart) / speed
  timelineStart: number;
  timelineEnd: number;
}

export const STOCK_CLIPS = [
  {
    id: 'stock-fire',
    name: 'Campfire Sparks',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    duration: 15,
  },
  {
    id: 'stock-canyon',
    name: 'Desert Canyon Flyover',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
    duration: 14.2,
  },
  {
    id: 'stock-phone',
    name: 'Smart Tech Showcase',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
    duration: 14.8,
  },
  {
    id: 'stock-scooter',
    name: 'Scooter Ride City',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4',
    duration: 15,
  },
  {
    id: 'stock-surf',
    name: 'Surfing the Waves',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4',
    duration: 15,
  }
];
