import type { VideoCategory } from '../lib/types';

export interface CuratedVideoItem {
  id: string;
  youtubeId: string;
  title: string;
  channel: string;
  category: Exclude<VideoCategory, 'Parent Approved'>;
  durationLabel: string;
  gradeBand: string;
  description: string;
}

/**
 * Curated educational Classes 6-12 STEM & Islamic Story YouTube videos
 * (all verified embeddable via youtube.com/oembed).
 */
export const CURATED_SAFE_VIDEOS: CuratedVideoItem[] = [
  {
    id: 'curated-stem-algebra',
    youtubeId: 'NybHckSEQBI',
    title: 'Algebra Basics: What Is Algebra?',
    channel: 'mathantics',
    category: 'STEM',
    durationLabel: '12 min',
    gradeBand: 'Classes 6–9',
    description: 'Visual foundation of variables, equations, and algebraic thinking.',
  },
  {
    id: 'curated-stem-calculus',
    youtubeId: 'WUvTyaaNkzM',
    title: 'The Essence of Calculus',
    channel: '3Blue1Brown',
    category: 'STEM',
    durationLabel: '17 min',
    gradeBand: 'Classes 10–12',
    description: 'Intuitive geometric look at derivatives, integrals, and limits.',
  },
  {
    id: 'curated-stem-physics',
    youtubeId: 'ZM8ECpBuQYE',
    title: 'Motion in a Straight Line: Physics #1',
    channel: 'CrashCourse',
    category: 'STEM',
    durationLabel: '10 min',
    gradeBand: 'Classes 8–11',
    description: 'Velocity, acceleration, and kinematic graphs made crystal clear.',
  },
  {
    id: 'curated-stem-biology',
    youtubeId: 'QnQe0xW_JY4',
    title: 'Carbon & Biomolecules: Biology #1',
    channel: 'CrashCourse',
    category: 'STEM',
    durationLabel: '12 min',
    gradeBand: 'Classes 9–12',
    description: 'Why carbon forms the backbone of life and cellular chemistry.',
  },
  {
    id: 'curated-stem-chemistry',
    youtubeId: 'FSyAehMdpyI',
    title: 'The Nucleus & Atomic Structure: Chemistry #1',
    channel: 'CrashCourse',
    category: 'STEM',
    durationLabel: '10 min',
    gradeBand: 'Classes 7–11',
    description: 'Protons, neutrons, isotopes, and atomic mass explained simply.',
  },
  {
    id: 'curated-stem-python',
    youtubeId: 'kqtD5dpn9C8',
    title: 'Python for Beginners — Full Core Foundations',
    channel: 'Programming with Mosh',
    category: 'STEM',
    durationLabel: '60 min',
    gradeBand: 'Classes 7–12',
    description: 'Step-by-step Python variables, loops, functions, and clean logic.',
  },
  {
    id: 'curated-stem-khwarizmi',
    youtubeId: 'oyhOlGsDXP8',
    title: 'Al-Khwarizmi: Father of Algebra & Algorithms',
    channel: 'Science & History',
    category: 'STEM',
    durationLabel: '6 min',
    gradeBand: 'Classes 6–12',
    description: 'How Baghdad’s House of Wisdom shaped modern algebra and computing.',
  },
  {
    id: 'curated-stem-haytham',
    youtubeId: '1AaMYklWFfs',
    title: 'Ibn al-Haytham: Pioneer of Optics & Scientific Method',
    channel: 'History of Science',
    category: 'STEM',
    durationLabel: '8 min',
    gradeBand: 'Classes 6–12',
    description: 'The Kitab al-Manazir experiments that launched modern physics.',
  },
  {
    id: 'curated-islamic-musa',
    youtubeId: 'C1k0c2LIIVg',
    title: 'Story of Prophet Musa (AS): Courage & Trust in Allah',
    channel: 'Islamic Stories',
    category: 'Islamic Story',
    durationLabel: '14 min',
    gradeBand: 'All Ages',
    description: 'Lessons in sincerity, courage, and reliance on Allah.',
  },
  {
    id: 'curated-islamic-fatihah',
    youtubeId: 'rgcOIJCCNy4',
    title: 'Reflections on Surah Al-Fatihah',
    channel: 'FreeQuranEducation',
    category: 'Islamic Story',
    durationLabel: '11 min',
    gradeBand: 'All Ages',
    description: 'Visual illustrated journey through the opening chapter of the Quran.',
  },
];

/**
 * Extracts a validated 11-character YouTube video ID from standard watch URLs,
 * youtu.be short links, embed URLs, shorts links, or a raw 11-char video ID.
 */
export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(withProto);
    const host = url.hostname.replace(/^www\./i, '').toLowerCase();

    if (host === 'youtu.be') {
      const candidate = url.pathname.split('/').filter(Boolean)[0] || '';
      return /^[a-zA-Z0-9_-]{11}$/.test(candidate) ? candidate : null;
    }

    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const vParam = url.searchParams.get('v') || '';
      if (/^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;

      const segments = url.pathname.split('/').filter(Boolean);
      if (
        segments.length >= 2 &&
        ['embed', 'shorts', 'live', 'v'].includes(segments[0]) &&
        /^[a-zA-Z0-9_-]{11}$/.test(segments[1])
      ) {
        return segments[1];
      }
    }
  } catch {
    // Fall back to regex check below
  }

  const fallbackMatch = trimmed.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([a-zA-Z0-9_-]{11})/);
  return fallbackMatch?.[1] || null;
}
