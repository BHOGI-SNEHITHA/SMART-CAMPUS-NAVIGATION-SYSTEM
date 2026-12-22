import {
  CheckCircle2,
  XCircle,
  BookOpenCheck,
  Clock,
} from 'lucide-react';

/**
 * Exact Phase 3 Faculty Availability Status Palette:
 *  1. Available        — Green
 *  2. Not Available    — Red
 *  3. In Class         — Yellow
 *  4. Temporarily Away — Orange
 */
export const FACULTY_STATUS_OPTIONS = [
  {
    value: 'available',
    label: 'Available',
    description: 'Inside cabin and open for student meetings',
    color: '#15803D',
    bg: '#DCFCE7',
    border: '#86EFAC',
    dot: '#16A34A',
    icon: CheckCircle2,
  },
  {
    value: 'not_available',
    label: 'Not Available',
    description: 'Away from campus or not accepting visits',
    color: '#B91C1C',
    bg: '#FEE2E2',
    border: '#FCA5A5',
    dot: '#DC2626',
    icon: XCircle,
  },
  {
    value: 'in_class',
    label: 'In Class',
    description: 'Currently taking a lecture or lab session',
    color: '#A16207',
    bg: '#FEF9C3',
    border: '#FDE047',
    dot: '#EAB308',
    icon: BookOpenCheck,
  },
  {
    value: 'temporarily_away',
    label: 'Temporarily Away',
    description: 'Short break or meeting — returning soon',
    color: '#C2410C',
    bg: '#FFEDD5',
    border: '#FDBA74',
    dot: '#F97316',
    icon: Clock,
  },
];

export function getFacultyStatusMeta(status) {
  return (
    FACULTY_STATUS_OPTIONS.find((opt) => opt.value === status) ||
    FACULTY_STATUS_OPTIONS[1]
  );
}

export function formatLastUpdated(isoOrSql) {
  if (!isoOrSql) return 'Not updated yet';
  const normalized = isoOrSql.includes('T') ? isoOrSql : `${isoOrSql.replace(' ', 'T')}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return isoOrSql;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}
