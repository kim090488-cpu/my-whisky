-- admin_action_type에 'update_feedback' 값 추가
-- feedback 상태 변경(open/in_progress/resolved) 및 관리자 메모 수정 시 admin_actions에 기록
alter type admin_action_type add value if not exists 'update_feedback';
