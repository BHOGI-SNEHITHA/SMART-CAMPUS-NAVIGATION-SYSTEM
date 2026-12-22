import {
  DoorOpen,
  Building2,
  BookOpen,
  Utensils,
  Briefcase,
  FlaskConical,
  CarFront,
  Landmark,
} from 'lucide-react';

export const LOCATION_CATEGORIES = [
  { value: 'gate', label: 'Main Gate', color: '#0B2E59', bg: '#E6EEF8', icon: DoorOpen },
  { value: 'academic', label: 'Academic Block', color: '#1554A1', bg: '#E8F1FC', icon: Building2 },
  { value: 'library', label: 'Library', color: '#0F766E', bg: '#E6F7F5', icon: BookOpen },
  { value: 'canteen', label: 'Canteen', color: '#B45309', bg: '#FEF3C7', icon: Utensils },
  { value: 'admin', label: 'Admin Office', color: '#4338CA', bg: '#EEF2FF', icon: Briefcase },
  { value: 'lab', label: 'Laboratory', color: '#0369A1', bg: '#E0F2FE', icon: FlaskConical },
  { value: 'parking', label: 'Parking Area', color: '#475569', bg: '#F1F5F9', icon: CarFront },
  { value: 'facility', label: 'Important Location', color: '#1D64BD', bg: '#EFF6FF', icon: Landmark },
];

export function getCategoryMeta(category) {
  return (
    LOCATION_CATEGORIES.find((c) => c.value === category) || {
      value: 'facility',
      label: 'Campus Location',
      color: '#1554A1',
      bg: '#E8F1FC',
      icon: Landmark,
    }
  );
}

/**
 * Extracts a unique campus location ID from any scanned QR payload:
 *  - Full URL with ?loc= or ?from= (e.g. http://host/navigate?loc=AITAM-MG-01)
 *  - Path URL (/navigate/AITAM-MG-01)
 *  - JSON string ({"locationId":"AITAM-MG-01"} or {"code":"AITAM-MG-01"})
 *  - Raw location code (AITAM-MG-01)
 */
export function parseLocationCodeFromQr(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';
  const trimmed = rawText.trim();

  // Try JSON format
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const candidate = parsed.locationId || parsed.loc || parsed.code || parsed.id;
      if (typeof candidate === 'string') {
        return candidate.trim().toUpperCase();
      }
    } catch {
      // Not valid JSON, continue parsing
    }
  }

  // Try URL format
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/')) {
    try {
      const url = new URL(trimmed, window.location.origin);
      const queryCode =
        url.searchParams.get('loc') ||
        url.searchParams.get('from') ||
        url.searchParams.get('locationId') ||
        url.searchParams.get('code');
      if (queryCode) {
        return queryCode.trim().toUpperCase();
      }
      const pathMatch = url.pathname.match(/\/navigate\/([^/]+)/i);
      if (pathMatch && pathMatch[1]) {
        return decodeURIComponent(pathMatch[1]).trim().toUpperCase();
      }
    } catch {
      // Fallback below
    }
  }

  // Raw location code
  return trimmed
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
}
