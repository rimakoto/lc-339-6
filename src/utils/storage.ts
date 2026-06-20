import type { Participant, Expense, HistorySnapshot } from "@/types";

const STORAGE_KEY = "bill-splitter-data-v1";
const HISTORY_KEY = "bill-splitter-history-v1";

interface StoredData {
  participants: Participant[];
  expenses: Expense[];
}

export function saveToStorage(participants: Participant[], expenses: Expense[]): void {
  try {
    const data: StoredData = { participants, expenses };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.error("Failed to save to localStorage:", e);
  }
}

export function loadFromStorage(): StoredData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as StoredData;
    if (!Array.isArray(data.participants) || !Array.isArray(data.expenses)) {
      return null;
    }
    return data;
  } catch (e) {
    console.error("Failed to load from localStorage:", e);
    return null;
  }
}

export function clearStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    console.error("Failed to clear localStorage:", e);
  }
}

export function saveHistoryToStorage(history: HistorySnapshot[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch (e) {
    console.error("Failed to save history to localStorage:", e);
  }
}

export function loadHistoryFromStorage(): HistorySnapshot[] | null {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as HistorySnapshot[];
    if (!Array.isArray(data)) return null;
    return data;
  } catch (e) {
    console.error("Failed to load history from localStorage:", e);
    return null;
  }
}

export function clearHistoryStorage(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch (e) {
    console.error("Failed to clear history localStorage:", e);
  }
}
