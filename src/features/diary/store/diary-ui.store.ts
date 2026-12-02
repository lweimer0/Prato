"use client";

import { create } from "zustand";

type DiaryUiState = {
  selectedDate: string;
  setSelectedDate: (date: string) => void;
};

export const useDiaryUiStore = create<DiaryUiState>((set) => ({
  selectedDate: "",
  setSelectedDate: (selectedDate) => set({ selectedDate }),
}));
