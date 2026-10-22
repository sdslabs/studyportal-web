/// Port of lib/core/theme/constants.dart
export const SP = {
  spRoyalBlue: "#20284C",
  spOffWhite: "#F0F1F5",
  spGrey: "#646675",
  spStrokeGrey: "#E3E2E8",
  spRed: "#CF4141",
  spGreyLittleDark: "#CECDD0",
  spGreen: "#0D891B",
  spLightBlue: "#3270E4",
  spFontGrey: "#646675",
} as const;

/** Course/branch card background colours, indexed by id % 4. */
export const SP_COLOR_LIST: string[] = [
  SP.spRoyalBlue,
  SP.spGreen,
  SP.spLightBlue,
  SP.spRed,
];

export const FILE_UPLOAD_LIMIT = 200 * 1024 * 1024;

const env = import.meta.env as Record<string, string | undefined>;

/**
 * Backend configuration — the equivalent of the Flutter build's
 * `--dart-define-from-file=config.json`. Set VITE_BACKEND_URL (or the plain
 * BACKEND_URL used by this repo's `.env.local`) to point at a server.
 */

/**
 * Empty means demo mode: the app runs against the in-browser mock backend
 * (src/api/mock.ts) with seeded data and instant fake sign-in, exactly as
 * the README describes.
 */
export const BACKEND_URL = (
  env.VITE_BACKEND_URL ?? env.BACKEND_URL ?? ""
).trim();
export const MOCK_BACKEND = BACKEND_URL === "";
