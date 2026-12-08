// 서버 사이드 admin RPC wrapper (2026-12-08)
//
// 모바일 lib/admin-rpc.ts와 쌍. supabase client가 Functions 타입을
// never로 fallback하는 패턴 때문에 중앙에서 캐스팅.
//
// RPC 정의: supabase/migrations/20261208200000_admin_rpc_centralized.sql
// (security definer + _require_admin 체크, update + admin_actions insert 원자적)
//
// 웹 server action은 이미 getAdminGuard로 1차 체크하지만, RPC 자체의
// _require_admin으로 defense-in-depth. RLS 사고 시 안전망.

import { createClient } from "@/lib/supabase/server";

type ReportStatus = "open" | "in_progress" | "resolved" | "dismissed";
type FeedbackStatus = "open" | "in_progress" | "resolved";

type RpcClient = {
  rpc: (fn: string, args: Record<string, unknown>) => Promise<{ error: { message: string } | null }>;
};

async function rpc(fn: string, args: Record<string, unknown>): Promise<{ error?: string }> {
  const supabase = await createClient();
  const client = supabase as unknown as RpcClient;
  const { error } = await client.rpc(fn, args);
  return error ? { error: error.message } : {};
}

export const serverAdminRpc = {
  hideTasting: (tasting_id: string, reason: string | null, report_id?: string | null) =>
    rpc("admin_hide_tasting", { p_tasting_id: tasting_id, p_reason: reason, p_report_id: report_id ?? null }),

  unhideTasting: (tasting_id: string) =>
    rpc("admin_unhide_tasting", { p_tasting_id: tasting_id }),

  hideComment: (comment_id: string, reason: string | null, report_id?: string | null) =>
    rpc("admin_hide_comment", { p_comment_id: comment_id, p_reason: reason, p_report_id: report_id ?? null }),

  unhideComment: (comment_id: string) =>
    rpc("admin_unhide_comment", { p_comment_id: comment_id }),

  suspendUser: (user_id: string, days: number, reason: string | null, report_id?: string | null) =>
    rpc("admin_suspend_user", { p_user_id: user_id, p_days: days, p_reason: reason, p_report_id: report_id ?? null }),

  unsuspendUser: (user_id: string) =>
    rpc("admin_unsuspend_user", { p_user_id: user_id }),

  updateReportStatus: (report_id: string, status: ReportStatus, note: string | null) =>
    rpc("admin_update_report_status", { p_report_id: report_id, p_status: status, p_note: note }),

  updateFeedbackStatus: (feedback_id: string, status: FeedbackStatus, admin_note: string | null) =>
    rpc("admin_update_feedback_status", { p_feedback_id: feedback_id, p_status: status, p_admin_note: admin_note }),
};
