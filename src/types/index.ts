export interface Participant {
  id: string;
  name: string;
}

export interface Expense {
  id: string;
  amount: number;
  payerId: string;
  participantIds: string[];
  note: string;
  createdAt: string;
}

export interface Settlement {
  from: string;
  to: string;
  amount: number;
}

export interface Balance {
  participantId: string;
  name: string;
  balance: number;
  paid: number;
  share: number;
}

export interface ParsedVoiceData {
  payerName?: string;
  amount?: number;
  note?: string;
  participantNames?: string[];
  shareAll?: boolean;
  participantCount?: number;
}

export type HistoryAction =
  | "addParticipant"
  | "removeParticipant"
  | "addExpense"
  | "removeExpense"
  | "resetAll"
  | "restoreSnapshot"
  | "init";

export interface HistorySnapshot {
  id: string;
  timestamp: string;
  action: HistoryAction;
  description: string;
  participants: Participant[];
  expenses: Expense[];
}

export interface AppState {
  participants: Participant[];
  expenses: Expense[];
  history: HistorySnapshot[];
  addParticipant: (name: string) => string | null;
  removeParticipant: (id: string) => void;
  addExpense: (expense: Omit<Expense, "id" | "createdAt">) => void;
  removeExpense: (id: string) => void;
  resetAll: () => void;
  loadState: () => void;
  restoreSnapshot: (snapshotId: string) => void;
  clearHistory: () => void;
}
