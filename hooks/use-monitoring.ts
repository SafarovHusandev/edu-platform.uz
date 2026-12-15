'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';

// Backend: src/modules/monitoring (faqat superadmin)
export type HealthLevel = 'ok' | 'warn' | 'critical';

export interface ServerHealth {
  status: HealthLevel;
  checks: Record<'cpu' | 'eventLoop' | 'memory' | 'errors' | 'latency' | 'database' | 'disk', HealthLevel>;
  checkedAt: string;
  process: {
    startedAt: string;
    uptimeSec: number;
    cpuPercent: number;
    eventLoop: { meanMs: number; p99Ms: number };
    nodeVersion: string;
    memory: { rssMb: number; heapUsedMb: number; heapTotalMb: number };
  };
  system: {
    platform: string;
    cpus: number;
    loadAvg: number[];
    memory: { totalMb: number; freeMb: number; usedPercent: number };
  };
  database: { state: string; pingMs: number | null; dataSizeMb: number | null; collections?: number };
  disk: { totalGb: number; freeGb: number; usedPercent: number } | null;
  sockets: { connections: number; liveQuiz: number; typingRace: number };
  traffic: {
    requestsPerMinute: number;
    errorRate: number;
    latencyMs: { p50: number; p95: number };
    totalRequests: number;
    totalErrors: number;
    timeline: { at: string; requests: number; errors: number }[];
    topRoutes: { route: string; count: number; errors: number; avgMs: number }[];
  };
}

export interface ActivityDay {
  date: string;
  logins: number;
  uniqueLogins: number;
  activeUsers: number;
  registrations: number;
  quizAttempts: number;
  pageViews: number;
}

export interface PlatformOverview {
  days: number;
  today: ActivityDay;
  yesterday: ActivityDay | null;
  series: ActivityDay[];
  loginMethods: { method: string; count: number }[];
  activeByRoleToday: { role: string; count: number }[];
  topPages: {
    days: number;
    items: { path: string; views: number; roles: { role: string; views: number }[] }[];
  };
}

export function useServerHealth() {
  return useQuery({
    queryKey: ['monitoring', 'server'],
    queryFn: async () => (await api.get<{ health: ServerHealth }>('/monitoring/server')).health,
    refetchInterval: 10_000,
    refetchIntervalInBackground: false,
  });
}

export function usePlatformOverview(days: number) {
  return useQuery({
    queryKey: ['monitoring', 'overview', days],
    queryFn: async () =>
      (await api.get<{ overview: PlatformOverview }>('/monitoring/overview', { days })).overview,
    refetchInterval: 60_000,
    placeholderData: (prev) => prev,
  });
}
