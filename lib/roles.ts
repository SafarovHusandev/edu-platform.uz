import type { Role, SubRole } from '@/types';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Brain,
  CircleHelp,
  CircleUserRound,
  ClipboardCheck,
  ClipboardList,
  FileBarChart,
  Crown,
  FolderTree,
  Gift,
  HeartHandshake,
  GraduationCap,
  House,
  Inbox,
  LayoutDashboard,
  Library,
  PackageCheck,
  PenLine,
  Receipt,
  RotateCw,
  ScrollText,
  Share2,
  Sparkles,
  Tag,
  TicketPercent,
  Trophy,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

export const ROLE_LABELS: Record<Role, string> = {
  student: "O'quvchi",
  teacher: "O'qituvchi",
  parent: 'Ota-ona',
  director: 'Direktor',
  admin: 'Administrator',
  superadmin: 'Bosh administrator',
};

export const SUB_ROLE_LABELS: Record<SubRole, string> = {
  psychologist: 'Psixolog',
};

export function subRoleLabel(subRole?: string | null) {
  if (!subRole) return "Oddiy o'qituvchi";
  return SUB_ROLE_LABELS[subRole as SubRole] ?? subRole;
}

export const ROLE_HOME: Record<Role, string> = {
  student: '/student',
  teacher: '/teacher',
  parent: '/parent',
  director: '/director',
  admin: '/admin',
  superadmin: '/admin',
};

// Menyu bandi yonidagi son belgisi qaysi ma'lumotdan olinadi
// (components/layout/use-nav-badges.ts'da hisoblanadi).
export type NavBadgeKey =
  'notifications' | 'incomingShares' | 'boardShares' | 'pendingReviews' | 'pendingUsers' | 'pendingRedemptions';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: NavBadgeKey;
  // Faqat shu manzilning o'zida faol bo'ladi (ichki sahifalarda emas)
  exact?: boolean;
  // Shu yo'llarda ham faol (masalan, Testlarim -> ulashilgan testlar sahifasi)
  alsoActive?: string[];
  // Faqat shu sub-roldagi o'qituvchiga ko'rinadi
  subRole?: SubRole;
}

export interface NavGroup {
  label?: string;
  items: NavItem[];
}

const ADMIN_NAV: NavGroup[] = [
  {
    items: [
      { label: 'Dashboard', href: '/admin', icon: LayoutDashboard, exact: true },
      { label: 'Foydalanuvchilar', href: '/admin/users', icon: Users, badge: 'pendingUsers' },
      { label: 'Kurslar', href: '/admin/courses', icon: GraduationCap },
      { label: 'Testlar', href: '/admin/quizzes', icon: ClipboardList },
      { label: 'Psixologik testlar', href: '/admin/psych-tests', icon: Brain },
      { label: 'Mukofotlar katalogi', href: '/admin/rewards', icon: Gift },
      {
        label: "Mukofot so'rovlari",
        href: '/admin/redemptions',
        icon: PackageCheck,
        badge: 'pendingRedemptions',
      },
      { label: 'Baraban savollari', href: '/admin/spin-questions', icon: CircleHelp },
      { label: 'Super-ustoz', href: '/super-teacher', icon: Sparkles },
      { label: 'Kategoriyalar', href: '/admin/categories', icon: FolderTree },
      { label: 'Kitob kategoriyalari', href: '/admin/book-categories', icon: Tag },
      { label: "To'lovlar", href: '/admin/payments', icon: Receipt },
      { label: 'Promokodlar', href: '/admin/promo-codes', icon: TicketPercent },
    ],
  },
  {
    label: 'Hisob',
    items: [
      { label: 'Reyting', href: '/leaderboard', icon: Trophy },
      { label: 'Bildirishnomalar', href: '/notifications', icon: Bell, badge: 'notifications' },
      { label: 'Profil', href: '/profile', icon: CircleUserRound },
    ],
  },
];

// Superadmin: admin menyusi + Monitoring (server holati va platforma faolligi)
// + direktor hisobotlari
const SUPERADMIN_NAV: NavGroup[] = ADMIN_NAV.map((group, i) =>
  i === 0
    ? {
        ...group,
        items: [
          group.items[0],
          { label: 'Monitoring', href: '/admin/monitoring', icon: Activity },
          { label: 'Hisobotlar', href: '/director', icon: FileBarChart },
          ...group.items.slice(1),
        ],
      }
    : group
);

// Direktor: faqat hisobotlarni ko'radi va PDF yuklaydi (hech narsani o'zgartirmaydi)
const DIRECTOR_NAV: NavGroup[] = [
  {
    items: [
      { label: 'Umumiy hisobot', href: '/director', icon: LayoutDashboard, exact: true },
      { label: "O'quvchilar", href: '/director/students', icon: GraduationCap },
      { label: "O'qituvchilar", href: '/director/teachers', icon: Users },
    ],
  },
  {
    label: 'Hisob',
    items: [
      { label: 'Bildirishnomalar', href: '/notifications', icon: Bell, badge: 'notifications' },
      { label: 'Profil', href: '/profile', icon: CircleUserRound },
    ],
  },
];

export const NAV_GROUPS: Record<Role, NavGroup[]> = {
  director: DIRECTOR_NAV,
  student: [
    {
      items: [
        { label: 'Asosiy', href: '/student', icon: House, exact: true },
        { label: 'Kurslarim', href: '/student/courses', icon: GraduationCap },
        { label: 'Testlar', href: '/student/quizzes', icon: ClipboardList },
        { label: 'Psixologik testlar', href: '/student/psych-tests', icon: Brain },
        { label: 'Kutubxona', href: '/library', icon: Library },
        { label: 'Sertifikatlar', href: '/student/certificates', icon: ScrollText },
      ],
    },
    {
      label: 'Olmos va mukofotlar',
      items: [
        { label: 'Kunlik baraban', href: '/student/daily-spin', icon: RotateCw },
        // /student/rewards/redemptions (so'rovlarim) ham shu band ostida
        { label: 'Mukofotlar', href: '/student/rewards', icon: Gift },
        { label: 'Reyting', href: '/leaderboard', icon: Trophy },
      ],
    },
    {
      label: 'Hisob',
      items: [
        // To'lovlar tarixi hamyon sahifasida
        { label: 'Hamyon', href: '/student/wallet', icon: Wallet },
        { label: 'Premium', href: '/premium', icon: Crown },
      ],
    },
  ],
  teacher: [
    {
      items: [
        { label: 'Dashboard', href: '/teacher', icon: LayoutDashboard, exact: true },
        { label: 'Kurslarim', href: '/teacher/courses', icon: GraduationCap },
        // Ulashilgan testlar shu bo'lim ichida; belgi — qabul qilinmagan ulashishlar soni
        {
          label: 'Testlarim',
          href: '/teacher/quizzes',
          icon: ClipboardList,
          badge: 'incomingShares',
          alsoActive: ['/teacher/quiz-shares'],
        },
        // Boshqa o'qituvchi yoki admin shu o'qituvchining o'ziga ishlash uchun bergan testlar
        { label: 'Menga berilgan testlar', href: '/teacher/assigned-quizzes', icon: ClipboardCheck },
        { label: 'Baholash', href: '/teacher/grading', icon: PenLine, badge: 'pendingReviews' },
        { label: 'Kitoblarim', href: '/teacher/books', icon: BookOpen },
        {
          label: 'Psixologik testlar',
          href: '/teacher/psych-tests',
          icon: Brain,
          subRole: 'psychologist',
        },
        // Interaktiv doska asboblari (jonli viktorina va boshqalar)
        { label: 'Super-ustoz', href: '/super-teacher', icon: Sparkles, badge: 'boardShares' },
      ],
    },
    {
      label: 'Natijalar',
      items: [
        { label: 'Statistika', href: '/teacher/stats', icon: BarChart3 },
        { label: 'Reyting', href: '/leaderboard', icon: Trophy },
        { label: 'Mukofotlar', href: '/student/rewards', icon: Gift },
      ],
    },
    {
      label: 'Hisob',
      items: [
        { label: 'Premium', href: '/premium', icon: Crown },
        { label: "To'lovlar tarixi", href: '/payments', icon: Receipt },
      ],
    },
  ],
  parent: [
    {
      items: [{ label: 'Farzandlarim', href: '/parent', icon: HeartHandshake }],
    },
    {
      label: 'Hisob',
      items: [
        { label: 'Bildirishnomalar', href: '/notifications', icon: Bell, badge: 'notifications' },
        { label: 'Profil', href: '/profile', icon: CircleUserRound },
      ],
    },
  ],
  admin: ADMIN_NAV,
  superadmin: SUPERADMIN_NAV,
};

// Mobil pastki menyu (o'quvchi, o'qituvchi va ota-ona). Admin uchun faqat yon panel.
export const MOBILE_NAV: Partial<Record<Role, NavItem[]>> = {
  student: [
    { label: 'Asosiy', href: '/student', icon: House, exact: true },
    { label: 'Kurslar', href: '/student/courses', icon: GraduationCap },
    { label: 'Testlar', href: '/student/quizzes', icon: ClipboardList },
    { label: 'Mukofot', href: '/student/rewards', icon: Gift },
    { label: 'Profil', href: '/profile', icon: CircleUserRound },
  ],
  teacher: [
    { label: 'Asosiy', href: '/teacher', icon: LayoutDashboard, exact: true },
    {
      label: 'Testlar',
      href: '/teacher/quizzes',
      icon: ClipboardList,
      badge: 'incomingShares',
      alsoActive: ['/teacher/quiz-shares'],
    },
    { label: 'Baholash', href: '/teacher/grading', icon: PenLine, badge: 'pendingReviews' },
    { label: 'Kurslar', href: '/teacher/courses', icon: GraduationCap },
    { label: 'Profil', href: '/profile', icon: CircleUserRound },
  ],
  parent: [
    { label: 'Farzandlar', href: '/parent', icon: HeartHandshake },
    { label: 'Xabarlar', href: '/notifications', icon: Bell, badge: 'notifications' },
    { label: 'Profil', href: '/profile', icon: CircleUserRound },
  ],
};

function matchesPath(href: string, pathname: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function isNavItemActive(item: NavItem, pathname: string) {
  if (item.alsoActive?.some((href) => matchesPath(href, pathname))) return true;
  if (item.exact) return pathname === item.href;
  return matchesPath(item.href, pathname);
}

// Yon menyuda yo'q, lekin header'da sarlavhasi ko'rinishi kerak bo'lgan sahifalar
// (bildirishnoma va profil — header'dagi qo'ng'iroq va foydalanuvchi menyusida).
const HEADER_ONLY_ITEMS: NavItem[] = [
  { label: 'Bildirishnomalar', href: '/notifications', icon: Bell },
  { label: 'Profil', href: '/profile', icon: CircleUserRound },
  { label: "To'lovlar tarixi", href: '/payments', icon: Receipt },
  { label: "So'rovlarim", href: '/student/rewards/redemptions', icon: Inbox },
  { label: 'Ulashilgan testlar', href: '/teacher/quiz-shares', icon: Share2 },
];

// Header'da joriy bo'lim nomini ko'rsatish uchun: eng uzun mos keladigan band
export function findActiveNavItem(role: Role, pathname: string) {
  const items = [...NAV_GROUPS[role].flatMap((group) => group.items), ...HEADER_ONLY_ITEMS];
  return items
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
}
