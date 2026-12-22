import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Grid2x2,
  Layers,
  MapPin,
  Maximize2,
  Minimize2,
  Newspaper,
  Pause,
  Play,
  RefreshCw,
  Search,
  Share2,
  Tv,
  Users,
  X
} from "lucide";

const ICON_MAP = {
  arrowLeft: ArrowLeft,
  arrowRight: ArrowRight,
  calendar: Calendar,
  calendarDays: CalendarDays,
  check: Check,
  chevronDown: ChevronDown,
  chevronLeft: ChevronLeft,
  chevronRight: ChevronRight,
  clock: Clock,
  download: Download,
  externalLink: ExternalLink,
  grid: Grid2x2,
  layers: Layers,
  mapPin: MapPin,
  maximize: Maximize2,
  minimize: Minimize2,
  newspaper: Newspaper,
  pause: Pause,
  play: Play,
  refresh: RefreshCw,
  search: Search,
  share: Share2,
  tv: Tv,
  users: Users,
  x: X
};

function serializeAttrs(attrs = {}) {
  return Object.entries(attrs)
    .map(([k, v]) => `${k}="${String(v).replace(/"/g, "&quot;")}"`)
    .join(" ");
}

export function lucideIcon(name, className = "w-4 h-4", strokeWidth = 1.75) {
  const nodes = ICON_MAP[name];
  if (!nodes) return "";
  const inner = nodes
    .map(([tag, attrs]) => `<${tag} ${serializeAttrs(attrs)} />`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" class="${className}" aria-hidden="true">${inner}</svg>`;
}
