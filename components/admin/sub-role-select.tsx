'use client';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useSetUserSubRole } from '@/hooks/use-users';
import { SUB_ROLE_LABELS, subRoleLabel } from '@/lib/roles';
import type { SubRole, User } from '@/types';

// Select null qiymatni "tanlanmagan" deb biladi, shuning uchun oddiy o'qituvchi — 'none'
const SUB_ROLE_OPTIONS = [
  { value: 'none', label: subRoleLabel(null) },
  ...Object.entries(SUB_ROLE_LABELS).map(([value, label]) => ({ value, label })),
];

// O'qituvchining sub-roli: tanlangan zahoti saqlanadi (admin va superadmin)
export function SubRoleSelect({
  user,
  size,
  className,
}: {
  user: User;
  size?: 'sm' | 'default';
  className?: string;
}) {
  const setSubRole = useSetUserSubRole();

  return (
    <Select
      value={user.subRole ?? 'none'}
      onValueChange={(v) =>
        setSubRole.mutate({
          id: user._id,
          subRole: !v || v === 'none' ? null : (v as SubRole),
        })
      }
      items={SUB_ROLE_OPTIONS}
      disabled={setSubRole.isPending}
    >
      <SelectTrigger size={size} className={className} aria-label={`${user.name} — sub-rol`}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {SUB_ROLE_OPTIONS.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
