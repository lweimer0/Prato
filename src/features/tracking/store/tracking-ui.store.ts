"use client";

import { create } from "zustand";

type TrackingUiState = {
  selectedDate: string;
  setSelectedDate: (date: string) => void;
};

export const useTrackingUiStore = create<TrackingUiState>((set) => ({
  selectedDate: "",
  setSelectedDate: (selectedDate) => set({ selectedDate }),
}));
