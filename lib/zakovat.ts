import type { ZakovatQuestion } from '@/types/zakovat';

// Backend cheklovlari (src/modules/zakovat/zakovat.model.js bilan bir xil)
export const ZAKOVAT_LIMITS = {
  titleMax: 120,
  subjectMax: 60,
  textMax: 1000,
  answerMax: 300,
  questionsMax: 100,
} as const;

export const ZAKOVAT_SECONDS = [30, 60, 90, 120] as const;

export const SAMPLE_QUESTIONS: Omit<ZakovatQuestion, '_id'>[] = [
  {
    text: 'Quyosh sistemasidagi eng katta sayyora qaysi?',
    answer: 'Yupiter',
    comment: "Yupiterning massasi qolgan barcha sayyoralar massasining yig'indisidan katta.",
  },
  {
    text: 'Alisher Navoiyning «Xamsa» asari nechta dostondan iborat?',
    answer: '5 ta',
    comment:
      "«Xamsa» arabcha «beshlik» degani: «Hayrat ul-abror», «Farhod va Shirin», «Layli va Majnun», «Sab'ai sayyor», «Saddi Iskandariy».",
  },
  {
    text: "Kabisa yilida fevral oyi necha kundan iborat bo'ladi?",
    answer: '29 kun',
    comment: "Kabisa yili odatda har 4 yilda bir marta keladi va 366 kun bo'ladi.",
  },
  {
    text: "Ibn Sinoning Yevropada asrlar davomida tibbiyot darsligi bo'lgan mashhur asari qanday nomlanadi?",
    answer: '«Tib qonunlari» («Al-Qonun fit-tib»)',
    comment: '',
  },
  {
    text: 'Normal atmosfera bosimida toza suv necha gradus Selsiyda qaynaydi?',
    answer: '100 °C',
    comment: "Tog'da bosim past bo'lgani uchun suv pastroq haroratda qaynaydi.",
  },
];

// Client tomonidagi tekshiruv: savol indeksi → xatolar
export function validateZakovatQuestions(questions: Omit<ZakovatQuestion, '_id'>[]) {
  const errors: Record<number, string[]> = {};
  questions.forEach((q, i) => {
    const list: string[] = [];
    if (!q.text.trim()) list.push('Savol matnini kiriting');
    if (!q.answer.trim()) list.push("To'g'ri javobni kiriting");
    if (list.length) errors[i] = list;
  });
  return errors;
}
