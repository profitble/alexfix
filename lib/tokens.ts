// Dynamic colors loaded from settings (will be updated at runtime)
let dynamicColors: {
  green: string;
  red: string;
  blue: string;
} | null = null;

export function setDynamicColors(colors: { green: string; red: string; blue: string }) {
  dynamicColors = colors;
}

export function getDynamicColors() {
  return dynamicColors;
}

export const colors = {
  brand: {
    get green() {
      return dynamicColors?.green || '#28954a';
    },
    get red() {
      return dynamicColors?.red || '#ea2258';
    },
    get blue() {
      return dynamicColors?.blue || '#1754D8';
    },
  },
  text: {
    label: '#363636',
    muted: '#828282',
    dark: '#4A4A4A',
    black: '#000000',
  },
  background: {
    sidebar: '#F9F9F9',
    active: '#EAEAEA',
    hover: '#F0F0F0',
    greenTint: '#F0F9F4',
  },
  border: {
    light: '#E6E6E6',
    hover: '#D1D1D1',
  },
  chart: {
    blue: '#2563EB',
    blueLight: '#3b82f6',
    blueLighter: '#60a5fa',
    blueLightest: '#93c5fd',
    bluePale: '#bfdbfe',
    green: '#10b981',
    grid: '#e5e7eb',
    text: '#6b7280',
  },
  tab: {
    active: '#1754D8',
    inactive: '#EAEAEA',
  },
  toast: {
    background: '#ffffff',
    border: '#e5e5e5',
    borderRadius: '12px',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
    padding: '16px',
    fontSize: '14px',
    fontWeight: '500',
    color: '#1a1a1a',
    error: {
      background: '#fef2f2',
      border: '#fecaca',
      text: '#991b1b',
      icon: '#dc2626',
    },
    success: {
      background: '#f0fdf4',
      border: '#bbf7d0',
      text: '#166534',
      icon: '#22c55e',
    },
    info: {
      background: '#eff6ff',
      border: '#bfdbfe',
      text: '#1e40af',
      icon: '#3b82f6',
    },
    warning: {
      background: '#fffbeb',
      border: '#fde68a',
      text: '#92400e',
      icon: '#f59e0b',
    },
  },
} as const;

export const sizing = {
  filterDropdown: '140px',
} as const;

export const borderRadius = {
  sm: 'rounded',
  md: 'rounded-lg',
  lg: 'rounded-2xl',
} as const;

export const constants = {
  payout: {
    ratePerThousandViews: 2,
    viewsPerThousand: 1000,
  },
  status: {
    activeThreshold: 4,
    attentionThreshold: 1,
  },
  table: {
    defaultPageSize: 10,
    weekDays: 7,
  },
  migration: {
    batchSize: 5,
    maxAttempts: 3,
    maxTimeMs: 30 * 60 * 1000,
    batchDelayMs: 2500,
    baseDelayMs: 2000,
    rateLimitDelayMs: 5000,
    maxDelayMs: 60000,
  },
  timestamp: {
    millisecondsPerSecond: 1000,
  },
  percentage: {
    multiplier: 100,
  },
  video: {
    minimumViews: 10000,
  },
  week: {
    divisor: 7.5,
    maxWeeksPerMonth: 4,
  },
  retry: {
    maxAttempts: 3,
    baseDelayMs: 2000,
  },
  formatting: {
    thousandThreshold: 1000,
    millionThreshold: 1000000,
  },
} as const;
