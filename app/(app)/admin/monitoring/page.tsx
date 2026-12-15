'use client';

import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { DashboardGreeting } from '@/components/dashboard/dashboard-ui';
import { LevelBadge, ServerHealthSection } from '@/components/monitoring/server-health';
import { PlatformActivitySection } from '@/components/monitoring/platform-activity';
import { usePlatformOverview, useServerHealth } from '@/hooks/use-monitoring';

// Faqat superadmin (proxy.ts va backend authorize('superadmin'))
export default function MonitoringPage() {
  const [days, setDays] = useState(14);
  const health = useServerHealth();
  const overview = usePlatformOverview(days);
  const checkedAt = health.data ? new Date(health.data.checkedAt) : null;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <DashboardGreeting
        title="Monitoring"
        subtitle="Server holati va platforma faolligi"
        actions={
          health.data && (
            <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
              <RefreshCw className={health.isFetching ? 'size-4 animate-spin' : 'size-4'} />
              {checkedAt?.toLocaleTimeString('uz-UZ', { hour12: false })} · har 10 soniyada
              <LevelBadge level={health.data.status} className="ml-1 px-2.5 py-1 text-[13px]" />
            </span>
          )
        }
      />

      <section aria-labelledby="server-title" className="flex flex-col gap-3.5">
        <h2 id="server-title" className="text-lg font-bold">
          Server holati
        </h2>
        <ServerHealthSection
          data={health.data}
          isLoading={health.isLoading}
          isError={health.isError}
          onRetry={() => health.refetch()}
        />
      </section>

      <section aria-labelledby="activity-title" className="flex flex-col gap-3.5">
        <h2 id="activity-title" className="text-lg font-bold">
          Platforma faolligi
        </h2>
        <PlatformActivitySection
          data={overview.data}
          isLoading={overview.isLoading}
          isError={overview.isError}
          onRetry={() => overview.refetch()}
          days={days}
          onDaysChange={setDays}
        />
      </section>
    </div>
  );
}
