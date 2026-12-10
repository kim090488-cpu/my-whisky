"use client";

import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { SearchBar } from "./search-bar";

export function MobileSearchButton() {
  const [open, setOpen] = useState(false);

  // 오버레이 열린 동안 바디 스크롤 잠금 + ESC 닫기
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-md p-1.5 text-foreground/70 transition-colors hover:bg-accent/50 hover:text-foreground md:hidden"
        aria-label="검색"
      >
        <Search className="size-5" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex flex-col bg-background/95 backdrop-blur md:hidden">
          <div className="flex items-center gap-2 border-b border-border/60 p-3">
            <div className="flex-1">
              <SearchBar
                autoFocus
                onNavigate={() => setOpen(false)}
                className="max-w-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="shrink-0 rounded-md p-2 text-muted-foreground hover:bg-accent/50 hover:text-foreground"
              aria-label="닫기"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
