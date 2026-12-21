---
name: "Warta Parlemen — DPRD Kabupaten Brebes"
description: "Authentic Indonesian parliamentary broadsheet & operational admin design system: Deep Nusantara Navy (#0B1F3A) masthead and sidebar, Parlemen Gold (#C99D44) double-rule trim, Sovereign Crimson (#8C1D24) editorial kickers, warm newsprint paper canvas (#F5F3EE / #F4F2EC), Newsreader broadsheet serif headlines, Plus Jakarta Sans UI sans, and IBM Plex Mono tabular timestamps."
colors:
  nusantara-navy: "#0B1F3A"
  nusantara-navy-deep: "#071426"
  nusantara-navy-hover: "#132D52"
  nusantara-navy-tint: "#E8EEF7"
  nusantara-navy-wash: "#F4F7FB"
  sovereign-crimson: "#8C1D24"
  sovereign-crimson-deep: "#6E141A"
  sovereign-crimson-tint: "#FBECEE"
  parlemen-gold: "#C99D44"
  parlemen-gold-light: "#DFB864"
  parlemen-gold-ink: "#9A7222"
  parlemen-gold-tint: "#F7F0DE"
  surface-panel: "#FFFFFF"
  surface-canvas: "#F5F3EE"
  surface-canvas-admin: "#F4F2EC"
  surface-rail: "#ECE8DF"
  surface-subtle: "#FAF8F4"
  surface-thead: "#F2EFE9"
  border-hairline: "#DDD7CB"
  border-strong: "#C8C0B1"
  ink-primary: "#14161A"
  ink-secondary: "#3C3A36"
  ink-muted: "#57534E"
  forest-pine: "#15803D"
  forest-pine-ink: "#14532D"
  forest-pine-tint: "#E6F7EC"
  ochre-signal: "#B45309"
  ochre-ink: "#78350F"
  ochre-tint: "#FEF3DC"
typography:
  display:
    fontFamily: "\"Newsreader\", Georgia, \"Times New Roman\", serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.13
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "\"Newsreader\", Georgia, \"Times New Roman\", serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.24
    letterSpacing: "-0.015em"
  title:
    fontFamily: "\"Plus Jakarta Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.01em"
  body:
    fontFamily: "\"Plus Jakarta Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  label:
    fontFamily: "\"Plus Jakarta Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "0.02em"
  mono:
    fontFamily: "\"IBM Plex Mono\", ui-monospace, SFMono-Regular, monospace"
    fontSize: "0.71875rem"
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: "0em"
    fontFeature: "tnum"
rounded:
  xs: "2px"
  sm: "3px"
  md: "4px"
  lg: "6px"
  xl: "8px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  base: "16px"
  lg: "20px"
  xl: "24px"
  2xl: "32px"
  topbar: "56px"
  sidebar: "240px"
components:
  button-primary:
    backgroundColor: "{colors.nusantara-navy}"
    textColor: "{colors.surface-panel}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
  button-primary-hover:
    backgroundColor: "{colors.nusantara-navy-hover}"
  button-secondary:
    backgroundColor: "{colors.surface-panel}"
    textColor: "{colors.ink-primary}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
  input-field:
    backgroundColor: "{colors.surface-panel}"
    textColor: "{colors.ink-primary}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "6px 12px"
  panel-surface:
    backgroundColor: "{colors.surface-panel}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
    padding: "20px"
---

# Design System: Warta Parlemen — DPRD Kabupaten Brebes

## Overview

**Creative North Star: "Warta Parlemen Nusantara — Warm Editorial Broadsheet & Civic Authority"**

Two cohesive web applications serving **Sekretariat DPRD Kabupaten Brebes** (`publik/` public portal and `admin/` operator workspace):

- **Portal Publik (`publik/`):** Warm ivory editorial newsprint canvas (`#F5F3EE`) framing crisp white broadsheet sheets (`#FFFFFF`) with warm stone borders (`#DDD7CB`), a multi-band official parliamentary masthead (`#071426` civic bar, white emblem & secretariat header, sticky `#0B1F3A` navigation bar with `#C99D44` gold trim), full-bleed photojournalism hero + `Sorotan Pilihan` side stack, live `Pimpinan & Anggota DPRD` directory widget, drop-cap broadsheet article reading pages, and a full 3-column institutional footer.
- **Panel Admin (`admin/`):** Anchored Deep Nusantara Navy left rail (`#0B1F3A`) with Parlemen Gold active bar (`#DFB864`), warm stone workspace canvas (`#F4F2EC`), simplified 2-stage content workflow (`Terjadwal` and `Publikasi` only), clean monochrome PDF exports, and zero browser-native popups or toasts.

## Colors

- **Ground & Surfaces:** `#F5F3EE` (Publik warm newsprint paper), `#F4F2EC` (Admin warm stone workspace), `#FFFFFF` (elevated sheets, tables, cards), `#FAF8F4` (subtle redaksi/caption tint), `#DDD7CB` / `#C8C0B1` (warm stone borders).
- **Institutional Palette:** Deep Nusantara Navy `#0B1F3A` (deep `#071426`, hover `#132D52`), Sovereign Crimson `#8C1D24` (breaking kickers, rubric tags, reading progress, blockquote rule), Parlemen Gold `#C99D44` / `#DFB864` (masthead hairline, emblem border, active nav trim).

## Typography

- **Broadsheet Headlines & Masthead:** `Newsreader` (optical serif with editorial italic & drop-cap support).
- **UI & Body Copy:** `Plus Jakarta Sans` with `tabular-nums` for metrics and tables.
- **Metadata & Timestamps:** `IBM Plex Mono` for compact dates, reading time, and schedule timestamps.
