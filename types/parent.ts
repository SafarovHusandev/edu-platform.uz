import type { Grade, User } from '@/types';
import type { StudentStats } from '@/hooks/use-stats';

// Ota-onaga ko'rinadigan farzand ma'lumotlari (telefon raqamsiz)
export interface ParentChild {
  _id: string;
  name: string;
  avatar?: string | null;
  grade?: Grade;
  diamonds?: number;
  streakCount?: number;
  lastLogin?: string | null;
}

export interface ChildQuizStats {
  finishedCount: number;
  // Faqat yakuniy baholangan (reviewed/expired) urinishlar bo'yicha; bo'lmasa null
  averageScore: number | null;
  passedCount: number;
  gradedCount: number;
  // Ochiq savollari ustoz tekshiruvini kutayotganlar
  pendingReviewCount: number;
  last30DaysCount: number;
  lastAttemptAt: string | null;
}

export interface ParentChildItem {
  linkId: string;
  child: ParentChild;
  linkedAt: string;
  quizStats: ChildQuizStats;
}

export type ChildAttemptStatus = 'submitted' | 'reviewed' | 'expired';

export interface ChildAttempt {
  _id: string;
  quiz: {
    _id: string;
    title: string;
    passingScore: number;
    teacher: { _id: string; name: string } | null;
  } | null;
  status: ChildAttemptStatus;
  attemptNumber: number;
  scorePercent: number;
  earnedPoints: number;
  totalPoints: number;
  passed: boolean;
  autoSubmitReason: 'violations' | 'time' | null;
  violationsCount: number;
  durationSeconds: number | null;
  submittedAt: string | null;
}

export interface ChildActivityDay {
  date: string; // YYYY-MM-DD (Toshkent)
  attempts: number;
  averageScore: number | null;
}

export interface ChildSummary {
  child: ParentChild;
  stats: StudentStats;
  quizStats: ChildQuizStats;
  activity: ChildActivityDay[];
  recentAttempts: ChildAttempt[];
}

export interface ParentLinkCode {
  code: string;
  expiresAt: string;
}

export interface LinkedParent {
  _id: string;
  parent: Pick<User, '_id' | 'name' | 'phone' | 'avatar'>;
  via: 'code' | 'admin';
  createdAt: string;
}

// Admin ko'radigan bog'lanish
export interface ParentLinkRecord {
  _id: string;
  parent: Pick<User, '_id' | 'name' | 'phone' | 'avatar'>;
  student: Pick<User, '_id' | 'name' | 'phone' | 'avatar' | 'grade'>;
  via: 'code' | 'admin';
  linkedBy: { _id: string; name: string; role: string } | null;
  createdAt: string;
}

// Ota-onaga ko'rinadigan olmos harakati (admin izohi va kim qilgani yo'q)
export type ChildDiamondSource =
  | 'quiz'
  | 'lesson'
  | 'spin'
  | 'live_quiz'
  | 'reward'
  | 'reward_refund'
  | 'attempt_revoked'
  | 'admin_adjust';

export interface ChildDiamondEntry {
  _id: string;
  amount: number;
  type: 'earn' | 'spend';
  source: ChildDiamondSource;
  title: string | null;
  balanceAfter: number;
  createdAt: string;
}

export interface ChildDiamondSummary {
  totalEarned: number;
  totalSpent: number;
  balance: number;
}

export interface ChildRedemption {
  _id: string;
  reward: { _id: string; title: string; image: string | null } | null;
  diamondsSpent: number;
  status: 'pending' | 'approved' | 'rejected' | 'delivered';
  rejectReason: string | null;
  createdAt: string;
  approvedAt: string | null;
  deliveredAt: string | null;
  rejectedAt: string | null;
}

export interface ChildCourse {
  _id: string;
  course: { _id: string; title: string; thumbnail: string | null } | null;
  status: 'active' | 'completed';
  progress: number;
  completedLessonsCount: number;
  totalLessons: number;
  enrolledAt: string;
  lastLessonAt: string | null;
}

export interface ChildCertificate {
  _id: string;
  certificateNumber: string;
  course: { _id: string; title: string } | null;
  issuedAt: string;
}
