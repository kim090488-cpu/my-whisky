// 관리자 액션 RPC wrapper (2026-12-08)
//
// supabase client가 database.ts의 Functions 타입을 never로 fallback하는
// 함정 때문에 RPC 호출 타입 추론이 깨짐. 여기서 중앙 캐스팅.
//
// RPC 정의: supabase/migrations/20261208200000_admin_rpc_centralized.sql
// (security definer + _require_admin 체크, update + admin_actions insert 원자적)

import { supabase } from "./supabase";

type ReportStatus = "open" | "in_progress" | "resolved" | "dismissed";
type FeedbackStatus = "open" | "in_progress" | "resolved";

type RpcClient = {
  rpc: (fn: string, args: Record<string, unknown>) => Promise<{ error: { message: string } | null }>;
};

const client = supabase as unknown as RpcClient;

export const adminRpc = {
  hideTasting: (p_tasting_id: string, p_reason: string | null, p_report_id?: string | null) =>
    client.rpc("admin_hide_tasting", { p_tasting_id, p_reason, p_report_id: p_report_id ?? null }),

  unhideTasting: (p_tasting_id: string) =>
    client.rpc("admin_unhide_tasting", { p_tasting_id }),

  hideComment: (p_comment_id: string, p_reason: string | null, p_report_id?: string | null) =>
    client.rpc("admin_hide_comment", { p_comment_id, p_reason, p_report_id: p_report_id ?? null }),

  unhideComment: (p_comment_id: string) =>
    client.rpc("admin_unhide_comment", { p_comment_id }),

  suspendUser: (p_user_id: string, p_days: number, p_reason: string | null, p_report_id?: string | null) =>
    client.rpc("admin_suspend_user", { p_user_id, p_days, p_reason, p_report_id: p_report_id ?? null }),

  unsuspendUser: (p_user_id: string) =>
    client.rpc("admin_unsuspend_user", { p_user_id }),

  updateReportStatus: (p_report_id: string, p_status: ReportStatus, p_note: string | null) =>
    client.rpc("admin_update_report_status", { p_report_id, p_status, p_note }),

  updateFeedbackStatus: (p_feedback_id: string, p_status: FeedbackStatus, p_admin_note: string | null) =>
    client.rpc("admin_update_feedback_status", { p_feedback_id, p_status, p_admin_note }),
};
