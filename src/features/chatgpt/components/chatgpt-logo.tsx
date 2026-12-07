import React from "react";

/** Generic "AI chat" mark for the ChatGPT app tile (not OpenAI's trademarked logo). */
export function ChatGptLogo({ className }: { className?: string }) {
  return (
    <span className={`flex items-center justify-center rounded-xl bg-[#10a37f] text-white ${className ?? ""}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-[55%]" aria-hidden>
        <path d="M21 12a8 8 0 0 1-11.8 7L4 20l1-4.6A8 8 0 1 1 21 12Z" />
        <path d="M8.5 10.5h7M8.5 13.5h4.5" />
      </svg>
    </span>
  );
}
