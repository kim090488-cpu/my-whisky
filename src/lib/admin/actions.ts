"use server";

import { revalidatePath } from "next/cache";
import { getAdminGuard } from "@/lib/admin/guards";
import { serverAdminRpc } from "@/lib/admin/rpc";

// ────────────────────────────────────────────────
// 모든 액션은 RPC 중앙화 (20261208200000_admin_rpc_centralized.sql):
//   - security definer + _require_admin() 체크 + update+log 원자적
//   - 여기 getAdminGuard는 1차 서버 사이드 가드. RPC가 최종 권한 확인
// ────────────────────────────────────────────────

// ────────────────────────────────────────────────
// 노트 숨김 / 복원
// ────────────────────────────────────────────────
export async function hideTasting(formData: FormData) {
  const { user, isAdmin } = await getAdminGuard();
  if (!user || !isAdmin) return { error: "관리자 권한이 필요합니다." };

  const id = String(formData.get("tasting_id") ?? "");
  const reason = String(formData.get("reason") ?? "").trim() || null;
  const reportId = String(formData.get("report_id") ?? "").trim() || null;
  if (!id) return { error: "tasting_id 누락" };

  const { error } = await serverAdminRpc.hideTasting(id, reason, reportId);
  if (error) return { error };

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function unhideTasting(formData: FormData) {
  const { user, isAdmin } = await getAdminGuard();
  if (!user || !isAdmin) return { error: "관리자 권한이 필요합니다." };

  const id = String(formData.get("tasting_id") ?? "");
  if (!id) return { error: "tasting_id 누락" };

  const { error } = await serverAdminRpc.unhideTasting(id);
  if (error) return { error };

  revalidatePath("/", "layout");
  return { ok: true };
}

// ────────────────────────────────────────────────
// 댓글 숨김 / 복원
// ────────────────────────────────────────────────
export async function hideComment(formData: FormData) {
  const { user, isAdmin } = await getAdminGuard();
  if (!user || !isAdmin) return { error: "관리자 권한이 필요합니다." };

  const id = String(formData.get("comment_id") ?? "");
  const reason = String(formData.get("reason") ?? "").trim() || null;
  const reportId = String(formData.get("report_id") ?? "").trim() || null;
  if (!id) return { error: "comment_id 누락" };

  const { error } = await serverAdminRpc.hideComment(id, reason, reportId);
  if (error) return { error };

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function unhideComment(formData: FormData) {
  const { user, isAdmin } = await getAdminGuard();
  if (!user || !isAdmin) return { error: "관리자 권한이 필요합니다." };

  const id = String(formData.get("comment_id") ?? "");
  if (!id) return { error: "comment_id 누락" };

  const { error } = await serverAdminRpc.unhideComment(id);
  if (error) return { error };

  revalidatePath("/", "layout");
  return { ok: true };
}

// ────────────────────────────────────────────────
// 사용자 정지 / 해제
// ────────────────────────────────────────────────
export async function suspendUser(formData: FormData) {
  const { user, isAdmin } = await getAdminGuard();
  if (!user || !isAdmin) return { error: "관리자 권한이 필요합니다." };

  const userId = String(formData.get("user_id") ?? "");
  const daysStr = String(formData.get("days") ?? "7");
  const reason = String(formData.get("reason") ?? "").trim() || null;
  const reportId = String(formData.get("report_id") ?? "").trim() || null;

  if (!userId) return { error: "user_id 누락" };
  if (userId === user.id) return { error: "본인을 정지할 수 없어요." };
  const days = Number(daysStr);
  if (!Number.isFinite(days) || days < 1 || days > 365)
    return { error: "정지 기간은 1~365일." };

  const { error } = await serverAdminRpc.suspendUser(userId, days, reason, reportId);
  if (error) return { error };

  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function unsuspendUser(formData: FormData) {
  const { user, isAdmin } = await getAdminGuard();
  if (!user || !isAdmin) return { error: "관리자 권한이 필요합니다." };

  const userId = String(formData.get("user_id") ?? "");
  if (!userId) return { error: "user_id 누락" };

  const { error } = await serverAdminRpc.unsuspendUser(userId);
  if (error) return { error };

  revalidatePath("/admin", "layout");
  return { ok: true };
}
