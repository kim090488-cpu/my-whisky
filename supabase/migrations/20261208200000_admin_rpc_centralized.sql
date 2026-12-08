-- ────────────────────────────────────────────────
-- 관리자 액션 RPC 중앙화 (2026-12-08)
--
-- 목적: 모바일이 anon-key로 직접 tastings/profiles/reports/feedback을
-- UPDATE하는 패턴을 security definer RPC 호출로 전환. RLS 느슨해지는
-- 사고가 있어도 RPC 자체의 is_admin 체크로 defense-in-depth.
--
-- 각 함수 공통:
--   - security definer + search_path 고정
--   - auth.uid() 기반 사용자 확인
--   - profiles.is_admin = true 체크
--   - 실패 시 42501 (insufficient_privilege) 에러
--   - 대상 테이블 UPDATE + admin_actions INSERT 원자적 실행
-- ────────────────────────────────────────────────

-- admin_action_type enum에 update_report 추가 (update_feedback은 20261204에 추가됨)
alter type public.admin_action_type add value if not exists 'update_report';

-- 헬퍼: 현재 요청이 admin인지 확인 (기존에 있으면 재선언)
create or replace function public._require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean;
begin
  if v_uid is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  select coalesce(is_admin, false) into v_is_admin
  from public.profiles where id = v_uid;
  if not coalesce(v_is_admin, false) then
    raise exception 'Admin required' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

grant execute on function public._require_admin() to authenticated;
revoke execute on function public._require_admin() from anon, public;

-- ────────────────────────────────────────────────
-- 1. admin_hide_tasting
-- ────────────────────────────────────────────────
create or replace function public.admin_hide_tasting(
  p_tasting_id uuid,
  p_reason text default null,
  p_report_id uuid default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid := public._require_admin();
begin
  update public.tastings
     set hidden_at = now(),
         hidden_by = v_admin_id,
         hidden_reason = p_reason
   where id = p_tasting_id;

  insert into public.admin_actions
    (admin_id, action, target_table, target_id, reason, related_report_id)
  values
    (v_admin_id, 'hide_tasting', 'tasting', p_tasting_id, p_reason, p_report_id);
end;
$$;

grant execute on function public.admin_hide_tasting(uuid, text, uuid) to authenticated;
revoke execute on function public.admin_hide_tasting(uuid, text, uuid) from anon, public;

-- ────────────────────────────────────────────────
-- 2. admin_unhide_tasting
-- ────────────────────────────────────────────────
create or replace function public.admin_unhide_tasting(
  p_tasting_id uuid
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid := public._require_admin();
begin
  update public.tastings
     set hidden_at = null,
         hidden_by = null,
         hidden_reason = null
   where id = p_tasting_id;

  insert into public.admin_actions
    (admin_id, action, target_table, target_id)
  values
    (v_admin_id, 'unhide_tasting', 'tasting', p_tasting_id);
end;
$$;

grant execute on function public.admin_unhide_tasting(uuid) to authenticated;
revoke execute on function public.admin_unhide_tasting(uuid) from anon, public;

-- ────────────────────────────────────────────────
-- 3. admin_hide_comment
-- ────────────────────────────────────────────────
create or replace function public.admin_hide_comment(
  p_comment_id uuid,
  p_reason text default null,
  p_report_id uuid default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid := public._require_admin();
begin
  update public.tasting_comments
     set hidden_at = now(),
         hidden_by = v_admin_id,
         hidden_reason = p_reason
   where id = p_comment_id;

  insert into public.admin_actions
    (admin_id, action, target_table, target_id, reason, related_report_id)
  values
    (v_admin_id, 'hide_comment', 'comment', p_comment_id, p_reason, p_report_id);
end;
$$;

grant execute on function public.admin_hide_comment(uuid, text, uuid) to authenticated;
revoke execute on function public.admin_hide_comment(uuid, text, uuid) from anon, public;

-- ────────────────────────────────────────────────
-- 4. admin_unhide_comment
-- ────────────────────────────────────────────────
create or replace function public.admin_unhide_comment(
  p_comment_id uuid
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid := public._require_admin();
begin
  update public.tasting_comments
     set hidden_at = null,
         hidden_by = null,
         hidden_reason = null
   where id = p_comment_id;

  insert into public.admin_actions
    (admin_id, action, target_table, target_id)
  values
    (v_admin_id, 'unhide_comment', 'comment', p_comment_id);
end;
$$;

grant execute on function public.admin_unhide_comment(uuid) to authenticated;
revoke execute on function public.admin_unhide_comment(uuid) from anon, public;

-- ────────────────────────────────────────────────
-- 5. admin_suspend_user
-- ────────────────────────────────────────────────
create or replace function public.admin_suspend_user(
  p_user_id uuid,
  p_days int,
  p_reason text default null,
  p_report_id uuid default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid := public._require_admin();
begin
  if p_user_id = v_admin_id then
    raise exception 'Cannot suspend self' using errcode = '22023';
  end if;
  if p_days < 1 or p_days > 365 then
    raise exception 'Days must be 1~365' using errcode = '22023';
  end if;

  update public.profiles
     set suspended_at = now(),
         suspended_until = now() + (p_days || ' days')::interval,
         suspension_reason = p_reason
   where id = p_user_id;

  insert into public.admin_actions
    (admin_id, action, target_table, target_id, reason, related_report_id)
  values
    (v_admin_id, 'suspend_user', 'user', p_user_id, p_reason, p_report_id);
end;
$$;

grant execute on function public.admin_suspend_user(uuid, int, text, uuid) to authenticated;
revoke execute on function public.admin_suspend_user(uuid, int, text, uuid) from anon, public;

-- ────────────────────────────────────────────────
-- 6. admin_unsuspend_user
-- ────────────────────────────────────────────────
create or replace function public.admin_unsuspend_user(
  p_user_id uuid
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid := public._require_admin();
begin
  update public.profiles
     set suspended_at = null,
         suspended_until = null,
         suspension_reason = null
   where id = p_user_id;

  insert into public.admin_actions
    (admin_id, action, target_table, target_id)
  values
    (v_admin_id, 'unsuspend_user', 'user', p_user_id);
end;
$$;

grant execute on function public.admin_unsuspend_user(uuid) to authenticated;
revoke execute on function public.admin_unsuspend_user(uuid) from anon, public;

-- ────────────────────────────────────────────────
-- 7. admin_update_report_status
-- ────────────────────────────────────────────────
create or replace function public.admin_update_report_status(
  p_report_id uuid,
  p_status public.report_status,
  p_note text default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid := public._require_admin();
  v_is_final boolean := p_status in ('resolved', 'dismissed');
begin
  update public.reports
     set status = p_status,
         resolution_note = nullif(trim(coalesce(p_note, '')), ''),
         resolved_by = case when v_is_final then v_admin_id else null end,
         resolved_at = case when v_is_final then now() else null end
   where id = p_report_id;

  insert into public.admin_actions
    (admin_id, action, target_table, target_id, reason, related_report_id)
  values
    (v_admin_id, 'update_report', 'report', p_report_id, p_status::text, p_report_id);
end;
$$;

grant execute on function public.admin_update_report_status(uuid, public.report_status, text) to authenticated;
revoke execute on function public.admin_update_report_status(uuid, public.report_status, text) from anon, public;

-- ────────────────────────────────────────────────
-- 8. admin_update_feedback_status
-- ────────────────────────────────────────────────
create or replace function public.admin_update_feedback_status(
  p_feedback_id uuid,
  p_status public.feedback_status,
  p_admin_note text default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_id uuid := public._require_admin();
begin
  update public.feedback
     set status = p_status,
         admin_note = nullif(trim(coalesce(p_admin_note, '')), ''),
         resolved_at = case when p_status = 'resolved' then now() else null end
   where id = p_feedback_id;

  insert into public.admin_actions
    (admin_id, action, target_table, target_id, reason)
  values
    (v_admin_id, 'update_feedback', 'feedback', p_feedback_id, p_status::text);
end;
$$;

grant execute on function public.admin_update_feedback_status(uuid, public.feedback_status, text) to authenticated;
revoke execute on function public.admin_update_feedback_status(uuid, public.feedback_status, text) from anon, public;
