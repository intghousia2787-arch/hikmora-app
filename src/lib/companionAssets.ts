import habibiThrivingImg from '../assets/images/habibi_thriving_1797765599313.jpg';
import habibiRestingImg from '../assets/images/habibi_resting_1797765600175.jpg';
import habibiSleepyImg from '../assets/images/habibi_sleepy_1797765600882.jpg';
import habibiAvatarImg from '../assets/images/habibi_avatar_1797765598766.jpg';
import type { CompanionMood } from './types';

export const COMPANION_MOOD_IMAGES: Record<CompanionMood, string> = {
  thriving: habibiThrivingImg,
  resting: habibiRestingImg,
  sleepy: habibiSleepyImg,
};

export const COMPANION_AVATAR_IMAGE = habibiAvatarImg;
