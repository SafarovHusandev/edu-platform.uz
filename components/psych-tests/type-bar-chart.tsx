import { formatNumber } from '@/lib/format';

export interface TypeBarRow {
  code: string;
  name: string;
  value: number;
}

// Tiplar bo'yicha bitta ko'rsatkich, kattasidan boshlab. Chiziqlar eng katta qiymatga nisbatan.
// Karta tor bo'lsa (telefon) nom chiziqning ustiga chiqadi
export function TypeBarChart({ rows, unit }: { rows: TypeBarRow[]; unit: string }) {
  const max = Math.max(...rows.map((row) => row.value)) || 1;
  const sorted = [...rows].sort((a, b) => b.value - a.value);
  return (
    <div className="@container">
      <ul className="flex flex-col gap-3">
        {sorted.map((row) => (
          <li
            key={row.code}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 @[26rem]:grid-cols-[14.75rem_minmax(0,1fr)_auto]"
          >
            <span className="text-[15px] font-medium wrap-anywhere">{row.name}</span>
            <span className="min-w-14 text-right text-[15px] font-bold whitespace-nowrap tabular-nums @[26rem]:order-last">
              {formatNumber(row.value)} {unit}
            </span>
            <span
              aria-hidden
              className="col-span-2 h-2.5 overflow-hidden rounded-r bg-muted @[26rem]:col-span-1"
            >
              <span
                className="block h-full rounded-r bg-primary"
                style={{ width: `${(row.value / max) * 100}%` }}
              />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
