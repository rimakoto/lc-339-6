import { create } from "zustand";
import type { Participant, Expense, AppState, HistorySnapshot, HistoryAction } from "@/types";
import { saveToStorage, loadFromStorage, clearStorage, saveHistoryToStorage, loadHistoryFromStorage, clearHistoryStorage } from "@/utils/storage";

const MAX_HISTORY = 50;

function generateId(): string {
  return Math.random().toString(36).slice(2, 11) + Date.now().toString(36);
}

function createSnapshot(
  participants: Participant[],
  expenses: Expense[],
  action: HistoryAction,
  description: string
): HistorySnapshot {
  return {
    id: generateId(),
    timestamp: new Date().toISOString(),
    action,
    description,
    participants: JSON.parse(JSON.stringify(participants)),
    expenses: JSON.parse(JSON.stringify(expenses)),
  };
}

function cloneParticipants(participants: Participant[]): Participant[] {
  return JSON.parse(JSON.stringify(participants)) as Participant[];
}

function cloneExpenses(expenses: Expense[]): Expense[] {
  return JSON.parse(JSON.stringify(expenses)) as Expense[];
}

function pushSnapshot(state: AppState, snapshot: HistorySnapshot): HistorySnapshot[] {
  const history = [snapshot, ...state.history];
  if (history.length > MAX_HISTORY) {
    return history.slice(0, MAX_HISTORY);
  }
  return history;
}

export const useAppStore = create<AppState>((set, get) => ({
  participants: [],
  expenses: [],
  history: [],

  addParticipant: (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return null;

    const exists = get().participants.some(
      (p) => p.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      return (
        get().participants.find(
          (p) => p.name.toLowerCase() === trimmed.toLowerCase()
        )?.id || null
      );
    }

    const newParticipant: Participant = {
      id: generateId(),
      name: trimmed,
    };

    set((state) => {
      const participants = [...state.participants, newParticipant];
      const snapshot = createSnapshot(
        participants,
        state.expenses,
        "addParticipant",
        `添加参与者：${trimmed}`
      );
      const history = pushSnapshot(state, snapshot);
      saveToStorage(participants, state.expenses);
      saveHistoryToStorage(history);
      return { participants, history };
    });

    return newParticipant.id;
  },

  removeParticipant: (id: string) => {
    set((state) => {
      const removed = state.participants.find((p) => p.id === id);
      const participants = state.participants.filter((p) => p.id !== id);
      const expenses = state.expenses
        .map((e) => ({
          ...e,
          participantIds: e.participantIds.filter((pid) => pid !== id),
        }))
        .filter((e) => e.payerId !== id && e.participantIds.length > 0);

      const snapshot = createSnapshot(
        participants,
        expenses,
        "removeParticipant",
        `移除参与者：${removed?.name || "未知"}`
      );
      const history = pushSnapshot(state, snapshot);
      saveToStorage(participants, expenses);
      saveHistoryToStorage(history);
      return { participants, expenses, history };
    });
  },

  addExpense: (expense) => {
    if (expense.amount <= 0 || !expense.payerId || expense.participantIds.length === 0) {
      return;
    }

    const newExpense: Expense = {
      ...expense,
      id: generateId(),
      createdAt: new Date().toISOString(),
    };

    set((state) => {
      const payer = state.participants.find((p) => p.id === expense.payerId);
      const expenses = [newExpense, ...state.expenses];
      const snapshot = createSnapshot(
        state.participants,
        expenses,
        "addExpense",
        `添加开销：${expense.note || "未备注"} ¥${expense.amount.toFixed(2)}（${payer?.name || "未知"}付）`
      );
      const history = pushSnapshot(state, snapshot);
      saveToStorage(state.participants, expenses);
      saveHistoryToStorage(history);
      return { expenses, history };
    });
  },

  removeExpense: (id: string) => {
    set((state) => {
      const removed = state.expenses.find((e) => e.id === id);
      const expenses = state.expenses.filter((e) => e.id !== id);
      const snapshot = createSnapshot(
        state.participants,
        expenses,
        "removeExpense",
        `删除开销：${removed?.note || "未备注"} ¥${removed?.amount.toFixed(2) || "0.00"}`
      );
      const history = pushSnapshot(state, snapshot);
      saveToStorage(state.participants, expenses);
      saveHistoryToStorage(history);
      return { expenses, history };
    });
  },

  resetAll: () => {
    set((state) => {
      const snapshot = createSnapshot([], [], "resetAll", "清空所有数据");
      const history = pushSnapshot(state, snapshot);
      clearStorage();
      saveHistoryToStorage(history);
      return { participants: [], expenses: [], history };
    });
  },

  restoreSnapshot: (snapshotId: string) => {
    const snapshot = get().history.find((h) => h.id === snapshotId);
    if (!snapshot) return;

    set((state) => {
      const newSnapshot = createSnapshot(
        snapshot.participants,
        snapshot.expenses,
        "restoreSnapshot",
        `恢复到：${snapshot.description}`
      );
      const history = pushSnapshot(state, newSnapshot);
      saveToStorage(snapshot.participants, snapshot.expenses);
      saveHistoryToStorage(history);
      return {
        participants: cloneParticipants(snapshot.participants),
        expenses: cloneExpenses(snapshot.expenses),
        history,
      };
    });
  },

  clearHistory: () => {
    clearHistoryStorage();
    set({ history: [] });
  },

  loadState: () => {
    const data = loadFromStorage();
    const historyData = loadHistoryFromStorage();
    if (data) {
      const history =
        historyData && historyData.length > 0
          ? historyData
          : [
              createSnapshot(
                data.participants,
                data.expenses,
                "init",
                "打开应用时的完整账单快照"
              ),
            ];
      set({
        participants: data.participants,
        expenses: data.expenses,
        history,
      });
      if (!historyData || historyData.length === 0) {
        saveHistoryToStorage(history);
      }
    } else if (historyData) {
      set({ history: historyData });
    }
  },
}));
