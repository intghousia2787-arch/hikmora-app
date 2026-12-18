import hayaThrivingImg from '../assets/images/haya_falcon_thriving_1797611239243.jpg';
import hayaRestingImg from '../assets/images/haya_falcon_resting_1797611240734.jpg';
import hayaSleepyImg from '../assets/images/haya_falcon_sleepy_1797611239759.jpg';
import hayaAvatarImg from '../assets/images/haya_falcon_avatar_1797611240418.jpg';
import type { CompanionMood } from './types';

export const COMPANION_MOOD_IMAGES: Record<CompanionMood, string> = {
  thriving: hayaThrivingImg,
  resting: hayaRestingImg,
  sleepy: hayaSleepyImg,
};

export const COMPANION_AVATAR_IMAGE = hayaAvatarImg;
