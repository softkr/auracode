export const AURA_CODE_WELCOME_PASTE_IMAGE_SHORTCUT = '{paste-image-shortcut}';
const AURA_CODE_WELCOME_PROVIDER_TIP = '/provider connects your model provider.';

export const AURA_CODE_WELCOME_DESIGN = {
  sectionTitles: {
    tips: 'Tips for getting started',
    news: "What's new · /changelog for history",
  },
  tipPool: [
    'Say what you want and how to verify it.',
    `Use @ for files; ${AURA_CODE_WELCOME_PASTE_IMAGE_SHORTCUT} for images.`,
    'Run /init to teach Aura Code this repo.',
    'Use /plan before a change that needs design or investigation.',
    'Use /context to check the current Session context budget.',
    'Use /sessions to resume earlier work.',
    'Use /history to review and branch from earlier prompts.',
    'Use /goal to keep long-running work focused on a finish line.',
    'Use /permission to choose how Aura Code handles tool approvals.',
    AURA_CODE_WELCOME_PROVIDER_TIP,
  ],
  wide: {
    tips: [
      'Say what you want and how to verify it.',
      `Use @ for files; ${AURA_CODE_WELCOME_PASTE_IMAGE_SHORTCUT} for images.`,
      'Run /init to teach Aura Code this repo.',
      AURA_CODE_WELCOME_PROVIDER_TIP,
    ],
    news: [
      'Send follow-ups while Aura Code works.',
      '/context shows read-only session context.',
    ],
  },
  stacked: {
    tips: [
      'Say what you want and how to verify it.',
      `@ files · ${AURA_CODE_WELCOME_PASTE_IMAGE_SHORTCUT} images · /init guidance`,
      '/provider model connections',
    ],
    news: ['Follow-ups wait while Aura Code works.', '/context budget'],
  },
  compact: {
    tips: [
      `@ files · ${AURA_CODE_WELCOME_PASTE_IMAGE_SHORTCUT} images`,
      '/init repo guidance',
      '/provider connections',
    ],
    news: ['Follow-ups wait', '/context budget'],
  },
  hero: {
    fullMinWidth: 72,
    mediumMinWidth: 35,
    microMinWidth: 11,
    fallbackTitle: 'A',
  },
} as const;

export const AURA_CODE_TERMINAL_WORDMARK = [
  ' █████╗ ██╗   ██╗██████╗  █████╗      ██████╗ ██████╗ ██████╗ ███████╗',
  '██╔══██╗██║   ██║██╔══██╗██╔══██╗    ██╔════╝██╔═══██╗██╔══██╗██╔════╝',
  '███████║██║   ██║██████╔╝███████║    ██║     ██║   ██║██║  ██║█████╗',
  '██╔══██║██║   ██║██╔══██╗██╔══██║    ██║     ██║   ██║██║  ██║██╔══╝',
  '██║  ██║╚██████╔╝██║  ██║██║  ██║    ╚██████╗╚██████╔╝██████╔╝███████╗',
  '╚═╝  ╚═╝ ╚═════╝ ╚═╝  ╚═╝╚═╝  ╚═╝     ╚═════╝ ╚═════╝ ╚═════╝ ╚══════╝',
] as const;

export const AURA_CODE_TERMINAL_MEDIUM_WORDMARK = [
  ' █████╗ ██╗   ██╗██████╗  █████╗',
  '██╔══██╗██║   ██║██╔══██╗██╔══██╗',
  '███████║██║   ██║██████╔╝███████║',
  '██╔══██║██║   ██║██╔══██╗██╔══██║',
  '██║  ██║╚██████╔╝██║  ██║██║  ██║',
  '╚═╝  ╚═╝ ╚═════╝ ╚═╝  ╚═╝╚═╝  ╚═╝',
] as const;

export const AURA_CODE_TERMINAL_MICRO_WORDMARK = [
  ' █████╗',
  '██╔══██╗',
  '███████║',
  '██╔══██║',
  '██║  ██║',
  '╚═╝  ╚═╝',
] as const;
