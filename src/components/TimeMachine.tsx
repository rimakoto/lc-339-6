import { useState } from "react";
import {
  History,
  RotateCcw,
  Clock,
  UserPlus,
  UserMinus,
  Receipt,
  Trash2,
  Sparkles,
  Trash,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
} from "lucide-react";
import { useAppStore } from "@/store";
import type { HistoryAction } from "@/types";

const ACTION_STYLES: Record<
  HistoryAction,
  { label: string; icon: typeof UserPlus; color: string; bg: string }
> = {
  addParticipant: {
    label: "添加成员",
    icon: UserPlus,
    color: "text-emerald-700",
    bg: "bg-emerald-100",
  },
  removeParticipant: {
    label: "移除成员",
    icon: UserMinus,
    color: "text-orange-700",
    bg: "bg-orange-100",
  },
  addExpense: {
    label: "添加开销",
    icon: Receipt,
    color: "text-blue-700",
    bg: "bg-blue-100",
  },
  removeExpense: {
    label: "删除开销",
    icon: Trash2,
    color: "text-red-700",
    bg: "bg-red-100",
  },
  resetAll: {
    label: "清空数据",
    icon: Trash,
    color: "text-red-700",
    bg: "bg-red-100",
  },
  restoreSnapshot: {
    label: "时光回溯",
    icon: RotateCcw,
    color: "text-purple-700",
    bg: "bg-purple-100",
  },
  init: {
    label: "初始化",
    icon: Sparkles,
    color: "text-gray-700",
    bg: "bg-gray-100",
  },
};

function formatTime(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const diff = now.getTime() - date.getTime();

  if (diff < 60 * 1000) {
    return "刚刚";
  }
  if (diff < 60 * 60 * 1000) {
    return `${Math.floor(diff / (60 * 1000))} 分钟前`;
  }
  if (diff < 24 * 60 * 60 * 1000) {
    return `${Math.floor(diff / (60 * 60 * 1000))} 小时前`;
  }

  return date.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function TimeMachine() {
  const history = useAppStore((s) => s.history);
  const restoreSnapshot = useAppStore((s) => s.restoreSnapshot);
  const clearHistory = useAppStore((s) => s.clearHistory);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showConfirm, setShowConfirm] = useState<string | null>(null);

  if (history.length === 0) {
    return null;
  }

  const handleRestore = (snapshotId: string) => {
    restoreSnapshot(snapshotId);
    setShowConfirm(null);
  };

  const displayHistory = isExpanded ? history : history.slice(0, 5);

  return (
    <div className="card animate-slide-up" style={{ animationDelay: "150ms" }}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-purple-500 to-purple-600 flex items-center justify-center shadow-lg shadow-purple-500/30">
            <History className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-xl font-bold font-display text-gray-800">
              时光机
            </h2>
            <p className="text-sm text-gray-500">
              共 {history.length} 个完整快照，可回到任意账单状态
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (window.confirm("确定要清空所有历史记录吗？这不会影响当前账单数据。")) {
              clearHistory();
            }
          }}
          className="btn-ghost text-xs"
          title="清空历史记录"
        >
          <Trash className="w-3.5 h-3.5" />
          <span>清空记录</span>
        </button>
      </div>

      <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1 -mr-1">
        {displayHistory.map((snapshot, index) => {
          const style = ACTION_STYLES[snapshot.action];
          const Icon = style.icon;
          const isConfirming = showConfirm === snapshot.id;

          return (
            <div
              key={snapshot.id}
              className="group relative pl-8"
              style={{ animationDelay: `${index * 20}ms` }}
            >
              {index < displayHistory.length - 1 && (
                <div className="absolute left-[15px] top-8 bottom-0 w-px bg-gradient-to-b from-amber-200 to-transparent" />
              )}

              <div
                className={`absolute left-0 top-1 w-8 h-8 rounded-full ${style.bg} flex items-center justify-center shadow-sm`}
              >
                <Icon className={`w-4 h-4 ${style.color}`} />
              </div>

              <div className="py-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${style.bg} ${style.color}`}>
                        {style.label}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-gray-400">
                        <Clock className="w-3 h-3" />
                        {formatTime(snapshot.timestamp)}
                      </span>
                    </div>
                    <p className="text-sm text-gray-700 truncate">
                      {snapshot.description}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {snapshot.participants.length} 位成员 · {snapshot.expenses.length} 笔开销 · 完整账本快照
                    </p>
                  </div>

                  {!isConfirming ? (
                    <button
                      type="button"
                      onClick={() => setShowConfirm(snapshot.id)}
                      className="btn-ghost text-xs flex-shrink-0"
                      title="恢复整个账单到此状态"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>恢复快照</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => handleRestore(snapshot.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium text-white bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 transition-all active:scale-95 shadow-sm"
                      >
                        <AlertTriangle className="w-3 h-3" />
                        <span>确认恢复</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowConfirm(null)}
                        className="inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-medium text-gray-500 bg-gray-100 hover:bg-gray-200 transition-all active:scale-95"
                        title="取消"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {history.length > 5 && (
        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="btn-ghost w-full mt-4 text-sm"
        >
          {isExpanded ? (
            <>
              <ChevronUp className="w-4 h-4" />
              <span>收起</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-4 h-4" />
              <span>查看全部 {history.length} 条记录</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}
