export const BOARD_DIMENSIONS = {
  width: 4000,
  height: 3000,
  edgePadding: 24,
  maxPosts: 100,
} as const;

export const PAPER_DIMENSIONS = {
  small: { width: 180, height: 120 },
  medium: { width: 240, height: 160 },
  large: { width: 320, height: 220 },
} as const;

export const BOARD_LIMITS = {
  messageMaxLength: 200,
  nicknameMaxLength: 12,
  cooldownSeconds: 300,
  localStateMaxAgeSeconds: 60 * 60 * 24 * 30,
} as const;

export const ANONYMOUS_COOKIE_NAME = "boarda_anonymous_id";
