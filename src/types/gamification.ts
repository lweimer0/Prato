export type GamificationStatus = {
  hasPremiumAccess: boolean;
  message: string | null;
};

export type GamificationDayRecord = {
  date: string;
  points: 10;
  source: "food_diary";
};

export type GamificationAwardResult = {
  awarded: boolean;
  hasDiaryEntries: boolean;
};

export const gamificationMilestones = [1, 3, 7, 14, 30] as const;
