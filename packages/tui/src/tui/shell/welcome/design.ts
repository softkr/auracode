export const AURA_CODE_WELCOME_PASTE_IMAGE_SHORTCUT = '{paste-image-shortcut}';

export interface TuiWelcomeTip {
  /** What to type; shown in the brand color. */
  readonly key: string;
  readonly text: string;
}

const FILES_TIP: TuiWelcomeTip = { key: '@', text: 'Point at files, folders or images' };
const INIT_TIP: TuiWelcomeTip = { key: '/init', text: 'Teach Aura Code this repository' };
const PROVIDER_TIP: TuiWelcomeTip = { key: '/provider', text: 'Connect a model' };

/** Welcome copy. The drawing has its own measures in `moon-jar.ts`. */
export const AURA_CODE_WELCOME_DESIGN: {
  readonly tipCount: number;
  readonly defaultTips: readonly TuiWelcomeTip[];
  readonly tipPool: readonly TuiWelcomeTip[];
} = {
  tipCount: 3,
  defaultTips: [FILES_TIP, INIT_TIP, PROVIDER_TIP],
  tipPool: [
    FILES_TIP,
    INIT_TIP,
    PROVIDER_TIP,
    { key: AURA_CODE_WELCOME_PASTE_IMAGE_SHORTCUT, text: 'Paste a screenshot' },
    { key: '/plan', text: 'Think a change through first' },
    { key: '/context', text: 'See how much context is left' },
    { key: '/sessions', text: 'Pick up earlier work' },
    { key: '/history', text: 'Branch from an earlier prompt' },
    { key: '/goal', text: 'Keep long work on course' },
    { key: '/permission', text: 'Choose which tools ask first' },
  ],
};
