export type Pose = {
  id: string;
  label: string;
  /** صورة معاينة إن وُجدت (تأتي من المزوّد الحقيقي) */
  image?: string;
};

export type Avatar = {
  id: string;
  name: string;
  /** تدرّج لوني يُستخدم كخلفية حين لا توجد صورة */
  gradient: string;
  poses: Pose[];
  /** أفاتار أنشأه المستخدم بنفسه */
  custom?: boolean;
  voiceId?: string;
};

export type ApiEnvelope<T> = {
  code: number;
  message: string;
  data: T;
};
