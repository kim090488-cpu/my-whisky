import { i18n } from "@/lib/i18n";
import type { ReportReason } from "@/types/database";

/** 현재 locale에 따라 reason label 반환 (reactive하진 않음 — i18n.locale이 바뀌는 시점에 다시 호출). */
export function reportReasonLabel(r: ReportReason): string {
  return i18n.t(`labels.reportReasons.${r}`);
}

/** 모든 reason의 label map (현재 locale 기준). 리렌더 안 됨. */
export const REPORT_REASON_LABEL: Record<ReportReason, string> = new Proxy(
  {} as Record<ReportReason, string>,
  { get: (_t, prop: string) => reportReasonLabel(prop as ReportReason) },
);

export const REPORT_REASONS: readonly ReportReason[] = [
  "spam", "abuse", "false_info", "copyright", "other",
];
