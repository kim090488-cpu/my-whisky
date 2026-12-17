"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban } from "lucide-react";
import { useTranslations } from "next-intl";
import { toggleUserBlock } from "@/lib/social/actions";

type Props = {
  targetUserId: string;
  initialBlocked: boolean;
  currentUserId: string | null;
  loginHref?: string;
  className?: string;
};

export function BlockButton({
  targetUserId,
  initialBlocked,
  currentUserId,
  loginHref,
  className,
}: Props) {
  const t = useTranslations("components.block");
  const router = useRouter();
  const [blocked, setBlocked] = useState(initialBlocked);
  const [pending, startTransition] = useTransition();

  if (currentUserId === targetUserId) return null;

  function handleClick() {
    if (!currentUserId) {
      router.push(loginHref ?? "/login");
      return;
    }
    if (pending) return;
    const label = blocked ? t("confirmUnblock") : t("confirmBlock");
    if (!confirm(label)) return;

    const prev = blocked;
    setBlocked(!blocked);

    startTransition(async () => {
      const fd = new FormData();
      fd.set("blocked_id", targetUserId);
      const res = await toggleUserBlock(fd);
      if (res?.error) {
        setBlocked(prev);
        alert(res.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={pending}
      title={blocked ? t("tooltipUnblock") : t("tooltipBlock")}
      className={
        "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs transition-colors disabled:opacity-50 " +
        (blocked
          ? "border border-destructive/40 text-destructive hover:bg-destructive/10"
          : "text-muted-foreground hover:text-destructive") +
        (className ? " " + className : "")
      }
    >
      <Ban className="size-3" />
      {blocked ? t("blocked") : t("block")}
    </button>
  );
}
