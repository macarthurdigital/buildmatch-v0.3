/**
 * Email design tokens — hex values derived from apps/web/src/index.css.
 *
 * CSS variables cannot be used inside email client inline styles, so all values
 * are expressed as plain hex. Keep this file in sync with index.css when the
 * app theme changes.
 *
 * Source mappings:
 *   primary   → --primary:  hsl(220, 15%, 15%)
 *   accent    → --accent:   hsl(152, 45%, 42%)  (teal)
 *   warning   → amber used for "action required" variant
 *   bodyBg    → --background: hsl(40, 12%, 85%) lightened for email readability
 *   card      → --card: hsl(0, 0%, 100%)
 *   heading   → --foreground: hsl(220, 20%, 10%)
 *   text      → --muted-foreground: hsl(220, 10%, 45%) (body copy)
 *   muted     → lighter muted, used for footer / helper text
 *   border    → --border: hsl(220, 10%, 90%)
 */

export const emailTheme = {
  /** Header bar background (default / neutral variant) */
  primary: "#1e2736",

  /** Header bar — success variant (teal, matches app accent) */
  success: "#1a6b52",

  /** Header bar — warning variant */
  warning: "#78400d",

  /** CTA button — default and success variants */
  accent: "#2d9d78",

  /** CTA button — warning variant */
  accentWarning: "#d97706",

  /** Page background (wraps the card) */
  bodyBg: "#f1f5f9",

  /** Card / email body background */
  card: "#ffffff",

  /** Summary / info block background */
  infoBlock: "#f8fafc",

  /** Primary heading color */
  heading: "#0f172a",

  /** Main body copy color */
  text: "#475569",

  /** Footer / helper text */
  muted: "#64748b",

  /** Divider / border */
  border: "#e2e8f0",

  /** Font stack — matches app --font-sans */
  fontFamily: "'Inter', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",

  /** Inter Google Fonts URL (same as app) */
  interFontUrl: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap",
} as const;

export type EmailTheme = typeof emailTheme;
