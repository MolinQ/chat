import type { FormEvent, DragEvent, ChangeEvent } from "react";
import { useRef, useState } from "react";

interface MessageInputProps {
  onSend: (content: string, file?: File | null) => void;
  onTyping?: (isTyping: boolean) => void;
  disabled?: boolean;
}

export default function MessageInput({
  onSend,
  onTyping,
  disabled,
}: MessageInputProps) {
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() && !file) return;
    onSend(text, file);
    setText("");
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function onDrop(e: DragEvent<HTMLTextAreaElement>) {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (f) setFile(f);
  }

  function onDragOver(e: DragEvent<HTMLTextAreaElement>) {
    e.preventDefault();
  }

  function handleTextChange(e: ChangeEvent<HTMLTextAreaElement>) {
    const newText = e.target.value;
    setText(newText);
    if (onTyping) {
      onTyping(newText.trim().length > 0);
    }
  }

  function handleBlur() {
    if (onTyping) {
      onTyping(false);
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] || null;
    setFile(f);
  }

  return (
    <form onSubmit={onSubmit} className="flex gap-1.5 sm:gap-2 items-end">
      <div className="flex-1 flex flex-col gap-1.5 sm:gap-2">
        {file && (
          <div className="flex items-center gap-1.5 sm:gap-2 px-2 py-1 bg-slate-700 rounded text-xs sm:text-sm">
            <span className="text-slate-300 truncate">{file.name}</span>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                if (fileInputRef.current) fileInputRef.current.value = "";
              }}
              className="text-red-400 hover:text-red-300 flex-shrink-0"
            >
              ×
            </button>
          </div>
        )}
        <textarea
          className="w-full px-2 sm:px-3 py-1.5 sm:py-2 rounded border border-white/10 bg-white/5 outline-none focus:ring-2 focus:ring-sky-500 resize-none min-h-[36px] sm:min-h-[40px] max-h-24 sm:max-h-32 text-white placeholder-slate-400 text-sm sm:text-base"
          placeholder="Сообщение..."
          value={text}
          onChange={handleTextChange}
          onBlur={handleBlur}
          onDrop={onDrop}
          onDragOver={onDragOver}
          disabled={disabled}
          rows={1}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              onSubmit(e);
            }
          }}
        />
      </div>
      <label className="inline-flex items-center justify-center px-2 sm:px-3 py-1.5 sm:py-2 rounded border border-white/10 bg-white/5 text-xs sm:text-sm cursor-pointer hover:bg-white/10 text-white flex-shrink-0">
        <svg
          className="w-4 h-4 sm:w-5 sm:h-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
          />
        </svg>
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={handleFileChange}
          disabled={disabled}
        />
      </label>
      <button
        className="px-3 sm:px-4 py-1.5 sm:py-2 rounded bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-medium text-xs sm:text-sm flex-shrink-0"
        type="submit"
        disabled={disabled || (!text.trim() && !file)}
      >
        <span className="hidden sm:inline">Отправить</span>
        <span className="sm:hidden">→</span>
      </button>
    </form>
  );
}
