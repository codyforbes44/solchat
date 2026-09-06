-- Move the DM participation helper out of the exposed API schema.
create schema if not exists private;
revoke all on schema private from anon, authenticated;
grant usage on schema private to authenticated, service_role;

create or replace function private.is_dm_participant(_conversation_id uuid, _user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.dm_conversations c
    where c.id = _conversation_id
      and (c.user_a = _user_id or c.user_b = _user_id)
  )
$$;

revoke all on function private.is_dm_participant(uuid, uuid) from public;
grant execute on function private.is_dm_participant(uuid, uuid) to authenticated, service_role;

-- Repoint the DM message policies at the relocated helper.
drop policy if exists "Participants read dm messages" on public.dm_messages;
drop policy if exists "Participants send dm messages" on public.dm_messages;
drop policy if exists "Participants can view their messages" on public.dm_messages;
drop policy if exists "Participants can send their messages" on public.dm_messages;

create policy "Participants read dm messages"
on public.dm_messages
for select
to authenticated
using (private.is_dm_participant(conversation_id, auth.uid()));

create policy "Participants send dm messages"
on public.dm_messages
for insert
to authenticated
with check (
  sender_id = auth.uid()
  and private.is_dm_participant(conversation_id, auth.uid())
);

drop function if exists public.is_dm_participant(uuid, uuid);

-- Wallet challenges are server-only: make the lock-down explicit.
drop policy if exists "No client access to wallet nonces" on public.wallet_nonces;
create policy "No client access to wallet nonces"
on public.wallet_nonces
for select
to authenticated
using (false);