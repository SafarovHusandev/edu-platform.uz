export type Role = "student" | "teacher" | "parent" | "director" | "admin" | "superadmin"

// Faqat role="teacher" uchun; null — oddiy o'qituvchi
export type SubRole = "psychologist"

export interface Grade {
  number: number | null
  letter: string | null
}

export type Tarif = "standart" | "premium"

export interface VerifiedByUser {
  _id: string
  name: string
  phone: string
  role: Role
}

export interface User {
  _id: string
  name: string
  phone: string
  role: Role
  subRole?: SubRole | null
  grade?: Grade
  avatar?: string
  diamonds?: number
  balance?: number
  tarif?: Tarif
  premiumExpiresAt?: string | null
  isBlocked?: boolean
  isVerified?: boolean
  verifiedBy?: VerifiedByUser | string | null
  verifiedAt?: string | null
  telegramId?: number | null
  telegramUsername?: string | null
  lastLogin?: string | null
  createdAt?: string
  updatedAt?: string
}

export interface Category {
  _id: string
  name: string
  description?: string
  createdAt?: string
}

export interface Course {
  _id: string
  title: string
  description: string
  category: Category | string
  teacher?: User | string
  price: number
  thumbnail?: string
  isPublished?: boolean
  rating?: number
  reviewsCount?: number
  studentsCount?: number
  lessonsCount?: number
  createdAt?: string
  updatedAt?: string
}

export interface BookCategory {
  _id: string
  name: string
  slug: string
  description?: string
  icon?: string | null
  isActive?: boolean
  createdAt?: string
}

export interface Book {
  _id: string
  title: string
  author: string
  description?: string
  category: BookCategory | string
  grade?: number | null
  uploadedBy?: User | string
  coverImage?: string | null
  file?: string | null
  isPublished?: boolean
  downloadsCount?: number
  // Baytda, fayl yuklanganda backend saqlaydi
  fileSize?: number | null
  createdAt?: string
  updatedAt?: string
}

export interface Lesson {
  _id: string
  course: string
  title: string
  description?: string
  content?: string
  order: number
  videoUrl?: string | null
  // Yuklangan video HLS'ga konvertatsiya qilinadi: ready bo'lsa `video.url` (imzolangan
  // master.m3u8), processing/failed — hali yo'q. "none" — tashqi havola (YouTube)
  videoStatus?: "none" | "processing" | "ready" | "failed"
  video?: { type: "hls"; url: string } | null
  // Backend bergan suv belgisi matni (ism); frontend ism + ID ni o'zi ko'rsatadi
  watermark?: string
  attachments?: string[]
  durationMinutes?: number | null
  isCompleted?: boolean
  // Kursga yozilmagan / kirish huquqi yo'q: backend faqat _id, title, order qaytaradi
  locked?: boolean
  createdAt?: string
}

export interface Enrollment {
  _id: string
  student: User | string
  course: Course | string
  progress?: number
  completedLessons?: string[]
  isCompleted?: boolean
  // "completed" — barcha darslar tugatilgan, sertifikat avtomatik yaratiladi
  status?: "active" | "completed" | string
  createdAt?: string
}

export interface Review {
  _id: string
  course: string
  student: User | string
  rating: number
  comment: string
  createdAt?: string
}

export interface Notification {
  _id: string
  user: string
  title: string
  message: string
  type?: string
  meta?: { quizId?: string; attemptId?: string; studentId?: string; url?: string }
  isRead: boolean
  createdAt: string
}

export type QuestionType = "multiple_choice" | "true_false" | "open_ended"

export interface QuestionOption {
  label: string
  text: string
}

export interface Question {
  _id: string
  quiz: string
  text: string
  type: QuestionType
  options?: QuestionOption[]
  correctAnswer?: number | boolean | null
  sampleAnswer?: string
  points: number
  order?: number
}

// Testni kimlar ishlaydi: sinflar (targetGrades) yoki aniq o'qituvchilar (targetTeachers)
export type QuizAudience = "students" | "teachers"

export type QuizTargetType = "standalone" | "course" | "lesson"

export interface TargetGrade {
  number: number
  letter?: string | null
  availableFrom?: string | null
  availableUntil?: string | null
  maxAttempts?: number | null
  timeLimit?: number | null
  effectiveMaxAttempts?: number
  effectiveTimeLimit?: number
}

export interface Quiz {
  _id: string
  title: string
  description?: string
  targetType: QuizTargetType
  targetId?: string | null
  createdBy?: User | string
  passingScore: number
  maxAttempts: number
  timeLimit?: number | null
  availableFrom?: string | null
  availableUntil?: string | null
  targetGrades: TargetGrade[]
  // Eski testlarda bo'lmaydi — "students" deb hisoblanadi
  audience?: QuizAudience
  // GET /quizzes/:id/answers'da to'liq, ro'yxatda faqat ID; test ishlovchiga berilmaydi
  // true — barcha o'qituvchilarga (targetTeachers bo'sh)
  allTeachers?: boolean
  targetTeachers?: (string | Pick<User, "_id" | "name" | "phone">)[]
  isActive?: boolean
  // Ko'chirishga qarshi nazorat — eski testlarda bo'lmasligi mumkin (standart: yoqilgan, 3)
  antiCheat?: QuizAntiCheat
  // Har bir o'quvchiga testdagi savollardan shuncha tasodifiy savol tushadi; null — hammasi
  questionsPerAttempt?: number | null
  questions?: Question[]
  questionsCount?: number
  // GET /quizzes — faqat login qilgan student uchun
  myAttempts?: QuizMyAttempts
  // GET /quizzes/my — o'qituvchi uchun
  stats?: QuizItemStats
  createdAt?: string
  updatedAt?: string
}

// maxViolations — shuncha marta test oynasidan chiqilsa test avtomatik yakunlanadi
// (0 — yakunlanmaydi, faqat ogohlantiriladi va o'qituvchiga ko'rsatiladi)
export interface QuizAntiCheat {
  enabled: boolean
  maxViolations: number
}

// tab_hidden — boshqa tab/ilovaga o'tdi (Ctrl+T, telefonda ilovadan chiqdi),
// window_blur — boshqa oynaga o'tdi (Alt+Tab), fullscreen_exit — to'liq ekrandan chiqdi
export type AttemptViolationKind = "tab_hidden" | "window_blur" | "fullscreen_exit"

export interface AttemptViolation {
  kind: AttemptViolationKind
  at: string
  durationMs?: number | null
}

export interface QuizMyAttempts {
  attemptsUsed: number
  attemptsRemaining: number
  maxAttempts: number
  bestScorePercent: number | null
  hasInProgress: boolean
  lastStatus: AttemptStatus | null
}

export interface QuizItemStats {
  attemptsCount: number
  avgScorePercent: number | null
  passRate: number | null
  pendingReviews: number
}

export interface AttemptAnswer {
  questionId: string
  givenAnswer: number | string | boolean
}

export interface EvaluatedAnswer {
  question: string
  givenAnswer?: number | string | boolean | null
  isCorrect: boolean
  pointsEarned: number
  feedback?: string | null
}

export type AttemptStatus = "in_progress" | "submitted" | "reviewed" | "expired"

export interface Attempt {
  _id: string
  quiz: string | Quiz
  student: string | User
  answers: EvaluatedAnswer[]
  // Shu urinishga tasodifiy tanlangan savollar; bo'lmasa — testdagi barcha savollar
  questions?: string[]
  totalPoints?: number
  earnedPoints?: number
  scorePercent?: number
  status: AttemptStatus
  passed?: boolean
  attemptNumber?: number
  startedAt?: string
  submittedAt?: string
  durationSeconds?: number | null
  violations?: AttemptViolation[]
  // Test davomida serverga saqlangan, hali baholanmagan javoblar (faqat in_progress).
  // true_false — boolean, multiple_choice — variant indeksi, open_ended — matn
  draftAnswers?: { question: string; givenAnswer: number | string | boolean }[]
  autoSubmitReason?: "violations" | "time" | null
}

export type QuizShareStatus = "pending" | "accepted" | "rejected"

// O'qituvchilar orasida test ulashish so'rovi. Qabul qilinganda qabul
// qiluvchi uchun testning nusxasi (clonedQuiz) yaratiladi.
export interface QuizShare {
  _id: string
  quiz: Pick<Quiz, "_id" | "title"> | string | null
  fromTeacher: Pick<User, "_id" | "name" | "phone"> | string | null
  toTeacher: Pick<User, "_id" | "name" | "phone"> | string | null
  status: QuizShareStatus
  clonedQuiz?: Pick<Quiz, "_id" | "title"> | string | null
  createdAt?: string
  respondedAt?: string | null
}

export type PaymentPurpose ="wallet" | "course" | "premium" | "donation"
export type PaymentStatus = "draft" | "progress" | "billing" | "hold" | "success" | "error" | "revert" | "expired"

// Admin `GET /payment` status filtri: berilmasa — expired'dan tashqari hammasi,
// "all" — expired ham, yoki vergul bilan bir nechta holat ("success,error")
export type PaymentStatusFilter = PaymentStatus | "all" | (string & {})

export interface Invoice {
  invoiceId: string
  purpose: PaymentPurpose
  amount: number
  status: PaymentStatus
  checkoutUrl?: string | null
  // useBalance=true bilan to'langanda — to'lov darhol yakunlangan
  paidWithBalance?: boolean
  courseId?: string
  plan?: PremiumPlanKey
  createdAt?: string
}

export type PremiumPlanKey = "30d" | "90d" | "180d" | "365d"

export interface PremiumPlan {
  days: number
  price: number
  pricePerMonth: number
  discountPercent: number
}

export type PremiumPlans = Record<PremiumPlanKey, PremiumPlan>

export interface PaymentRecord {
  invoiceId: string
  amount: number
  purpose: PaymentPurpose
  plan?: PremiumPlanKey | null
  course?: { _id: string; title?: string } | string | null
  status: PaymentStatus
  cardPan?: string | null
  paymentMethod?: 'card' | 'balance'
  paymentTime?: string | null
  createdAt: string
  // Faqat GET /payment (admin) javobida keladi
  user?: {
    name: string
    phone: string
    role?: string
    grade?: { number: number | null; letter: string | null } | null
  }
}

export interface Reward {
  _id: string
  title: string
  description?: string
  cost: number
  stock: number | null
  image?: string
  premiumOnly?: boolean
  isActive?: boolean
  // Katalogdagi tartib (admin belgilaydi): kichigi yuqorida
  order?: number
  createdAt?: string
}

export type RedemptionStatus = "pending" | "approved" | "delivered" | "rejected"

export interface RedemptionActor {
  _id: string
  name: string
  phone: string
}

export interface Redemption {
  _id: string
  reward: Reward | string
  student: User | string
  diamondsSpent: number
  status: RedemptionStatus
  adminNote?: string
  approvedBy?: RedemptionActor | string | null
  approvedAt?: string | null
  rejectedBy?: RedemptionActor | string | null
  rejectedAt?: string | null
  rejectReason?: string
  deliveredBy?: RedemptionActor | string | null
  deliveredAt?: string | null
  deliveryNote?: string
  createdAt: string
}

// Admin: bitta o'quvchining filtrga mos barcha mukofot so'rovlari
export interface RedemptionGroup {
  student: User | null
  redemptions: Redemption[]
  count: number
  totalDiamonds: number
}

export interface Certificate {
  _id: string
  certificateNumber: string
  student: User | string
  course: Course | string
  issuedAt: string
}

export interface PromoCode {
  _id: string
  code: string
  discountPercent: number
  expiresAt: string
  maxUses: number
  usedCount?: number
  isActive: boolean
}

export interface QuizStatsSummary {
  totalQuizzes: number
  totalAttempts: number
  avgScore: number
  passRate: number
}

export interface TeacherStats {
  courses: { total: number; published: number }
  students: { total: number }
  // count — kurslarga qo'yilgan baholar soni (0 bo'lsa avg ham 0, ya'ni "baho yo'q")
  rating: { avg: number; count: number }
  revenue: { total: number }
  quizzes: QuizStatsSummary
}

export interface CourseStats {
  enrollment: { active: number; completed: number; total: number; completionRate: number }
  rating: { avg: number; count: number }
  revenue: { total: number; paymentCount: number }
  quizzes: QuizStatsSummary
}

export interface TeacherRanking {
  rank: number
  _id: string
  name: string
  avatar?: string | null
  coursesCount: number
  quizzesCount: number
  lessonsCount: number
  booksCount: number
  studentsCount: number
  avgRating: number
  activityScore: number
}

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export interface ApiErrorShape {
  message: string
  errors?: Record<string, string[]>
}

// GET /users/class-roster — o'qituvchi uchun sinf o'quvchilari (minimal maydonlar)
export interface ClassRosterStudent {
  _id: string
  name: string
  avatar: string | null
}
