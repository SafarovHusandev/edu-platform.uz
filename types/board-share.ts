// Super-ustoz materiallarini o'qituvchilar orasida ulashish (backend: /board-shares)

import type { QuizShareStatus, User } from '@/types';

export type BoardShareKind = 'board-lesson' | 'zakovat' | 'live-quiz';

type TeacherRef = Pick<User, '_id' | 'name' | 'phone'> | string | null;

export interface BoardShare {
  _id: string;
  kind: BoardShareKind;
  item: string;
  title: string;
  fromTeacher: TeacherRef;
  toTeacher: TeacherRef;
  status: QuizShareStatus;
  // Qabul qilingandan keyin qabul qiluvchining nusxasi
  clonedItem: string | null;
  createdAt?: string;
  respondedAt?: string | null;
}
