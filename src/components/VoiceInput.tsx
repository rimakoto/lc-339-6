import { useState, useRef, useEffect } from "react";
import { Mic, X, AlertCircle, ShieldCheck } from "lucide-react";
import type { ParsedVoiceData } from "@/types";
import { parseVoiceInput } from "@/utils/voiceParser";

type AnySpeechRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  processLocally?: boolean;
  onresult: ((event: unknown) => void) | null;
  onerror: ((event: unknown) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechRecognitionCtor = new () => AnySpeechRecognition;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  }
}

interface VoiceInputProps {
  onParsed: (data: ParsedVoiceData, rawText: string) => void;
}

interface SpeechResult {
  0: { transcript: string };
  isFinal: boolean;
}

interface SpeechEvent {
  resultIndex: number;
  results: ArrayLike<SpeechResult>;
}

interface SpeechErrorEvent {
  error: string;
}

export default function VoiceInput({ onParsed }: VoiceInputProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSupported, setIsSupported] = useState(true);
  const recognitionRef = useRef<AnySpeechRecognition | null>(null);
  const finalRef = useRef("");

  useEffect(() => {
    const SpeechRecognitionAPI =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognitionAPI) {
      setIsSupported(false);
    }
  }, []);

  const startRecording = () => {
    setError(null);
    setTranscript("");
    setInterimTranscript("");
    finalRef.current = "";

    const SpeechRecognitionAPI =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      setError("当前浏览器不支持语音识别，请使用 Chrome 或 Edge 浏览器");
      return;
    }

    try {
      const recognition = new SpeechRecognitionAPI();
      if (!("processLocally" in recognition)) {
        setError("当前浏览器没有可用的本地语音识别能力。为保证不上传录音，本应用不会启用云端识别。");
        return;
      }

      recognition.lang = "zh-CN";
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.processLocally = true;

      recognition.onresult = (evt: unknown) => {
        const event = evt as SpeechEvent;
        let interim = "";
        let finalText = "";

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          if (result.isFinal) {
            finalText += result[0].transcript;
          } else {
            interim += result[0].transcript;
          }
        }

        if (finalText) {
          finalRef.current += finalText;
          setTranscript(finalRef.current);
        }
        setInterimTranscript(interim);
      };

      recognition.onerror = (evt: unknown) => {
        const event = evt as SpeechErrorEvent;
        console.error("语音识别错误:", event.error);
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setError("无法访问麦克风，请检查浏览器权限设置");
        } else if (event.error === "language-not-supported") {
          setError("本机缺少中文本地语音识别包，请在浏览器或系统设置中安装后重试");
        } else if (event.error !== "no-speech" && event.error !== "aborted") {
          setError(`语音识别出错：${event.error}`);
        }
        setIsRecording(false);
      };

      recognition.onend = () => {
        setIsRecording(false);
      };

      recognition.start();
      recognitionRef.current = recognition;
      setIsRecording(true);
    } catch (e) {
      setError("启动语音识别失败，请重试");
    }
  };

  const stopRecording = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setIsRecording(false);

    const fullText = (finalRef.current + interimTranscript).trim();
    if (fullText) {
      const parsed = parseVoiceInput(fullText);
      onParsed(parsed, fullText);
    }
  };

  const cancelRecording = () => {
    if (recognitionRef.current) {
      recognitionRef.current.abort();
      recognitionRef.current = null;
    }
    setIsRecording(false);
    setTranscript("");
    setInterimTranscript("");
    setError(null);
    finalRef.current = "";
  };

  if (!isSupported) {
    return (
      <div className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-red-700">
        <AlertCircle className="w-4 h-4 flex-shrink-0" />
        <span className="text-sm">当前浏览器不支持语音识别，建议使用 Chrome 或 Edge</span>
      </div>
    );
  }

  const displayText = (transcript + interimTranscript).trim();

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        {!isRecording ? (
          <button
            type="button"
            onClick={startRecording}
            className="btn-secondary"
            title="点击开始录音"
          >
            <Mic className="w-4 h-4" />
            <span>语音记账</span>
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={stopRecording}
              className="btn-primary animate-pulse"
              title="点击完成录音"
            >
              <Mic className="w-4 h-4" />
              <span>录音中...点击完成</span>
            </button>
            <button
              type="button"
              onClick={cancelRecording}
              className="btn-danger"
              title="取消录音"
            >
              <X className="w-4 h-4" />
              <span>取消</span>
            </button>
          </>
        )}
      </div>
      <div className="inline-flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-full px-3 py-1">
        <ShieldCheck className="w-3.5 h-3.5" />
        <span>仅启用本地识别，不上传录音</span>
      </div>

      {(isRecording || displayText) && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 to-blue-50 border border-emerald-200/50">
          {isRecording && (
            <div className="flex items-center gap-2 mb-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </span>
              <span className="text-sm font-medium text-emerald-700">
                正在聆听，请说话...
              </span>
            </div>
          )}
          {displayText && (
            <p className="text-sm text-gray-700 leading-relaxed">
              <span className="text-gray-400 mr-1">识别结果：</span>
              {displayText || "（等待语音输入）"}
            </p>
          )}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-red-700">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span className="text-sm">{error}</span>
        </div>
      )}

      {!isRecording && !displayText && !error && (
        <p className="text-xs text-gray-500">
          试试说："张三付了午饭两百块，四个人平摊"
        </p>
      )}
    </div>
  );
}
