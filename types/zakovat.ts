// Super-ustoz → Zakovat (backend: /zakovat)

export interface ZakovatQuestion {
  _id?: string;
  text: string;
  answer: string;
  comment: string;
}

export interface ZakovatSetSummary {
  _id: string;
  title: string;
  subject: string | null;
  grade: number | null;
  seconds: number;
  questionCount: number;
  updatedAt: string;
}

export interface ZakovatSet extends ZakovatSetSummary {
  questions: (ZakovatQuestion & { _id: string })[];
  createdBy: string;
  createdAt: string;
}

export interface ZakovatSetPayload {
  title: string;
  subject?: string | null;
  grade?: number | null;
  seconds: number;
  questions: Omit<ZakovatQuestion, '_id'>[];
}
