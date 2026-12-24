---
name: "DPRD Kabupaten Brebes — Sistem Jadwal Liputan & Daftar Hadir Dewan"
description: "Clean shadcn/ui neutral-zinc design system with crisp institutional slate-blue accents (#0F2942), Newsreader institutional headlines, IBM Plex Sans UI, IBM Plex Mono tabular metadata, and Lucide icons."
colors:
  background: "#FFFFFF"
  canvas-admin: "#FAFAFA"
  canvas-publik: "#F8F9FA"
  muted: "#F4F4F5"
  border: "#E4E4E7"
  input: "#D4D4D8"
  ink-primary: "#09090B"
  ink-secondary: "#3F3F46"
  ink-muted: "#71717A"
  action-primary: "#18181B"
  action-hover: "#27272A"
  brand-navy: "#0F2942"
  accent-crimson: "#991B1B"
  status-success: "#15803D"
  status-warning: "#B45309"
  status-destructive: "#DC2626"
typography:
  display:
    fontFamily: "\"Newsreader\", Georgia, \"Times New Roman\", serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.15
  body:
    fontFamily: "\"IBM Plex Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  mono:
    fontFamily: "\"IBM Plex Mono\", ui-monospace, SFMono-Regular, monospace"
    fontSize: "0.75rem"
    fontWeight: 500
    fontFeature: "tnum"
---

# Design System — DPRD Kabupaten Brebes

- **Architecture:** Clean shadcn/ui neutral Zinc scale (`#FFFFFF`, `#FAFAFA`, `#F4F4F5`, `#E4E4E7`, `#09090B`) paired with restrained institutional slate-blue (`#0F2942`) and subtle crimson accents (`#991B1B`).
- **Iconography:** Official `lucide` / `lucide-react` icon library across both Panel Admin and Portal Publik.
- **Typography:** Lean 3-font stack (`Newsreader` display serif, `IBM Plex Sans` UI sans, `IBM Plex Mono` tabular numerals/dates) with 16px root baseline and WCAG AA contrast.
- **Responsive Controls:** Touch-friendly `ResponsiveSelect` bottom-sheets on mobile, locked background scroll when sheets/search/chat are open, and high-visibility Spotlight + TV Signage (`#signage`) layouts for plenary rooms.
