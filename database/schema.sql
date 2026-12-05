
-- ChatSpace: sichere Erstellung privater Einzel-Chats
-- Für das bereits eingerichtete ChatSpace-Supabase-Projekt.

create or replace function public.create_direct_conversation(
  p_username text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current_user uuid;
  v_target_user uuid;
  v_conversation_id uuid;
  v_existing_conversation uuid;
begin
  v_current_user := auth.uid();

  if v_current_user is null then
    raise exception 'Du musst angemeldet sein.';
  end if;

  if p_username is null or length(trim(p_username)) < 3 then
    raise exception 'Bitte gib einen gültigen Benutzernamen ein.';
  end if;

  select p.id
    into v_target_user
  from public.profiles as p
  where lower(p.username) = lower(trim(p_username))
  limit 1;

  if v_target_user is null then
    raise exception 'Dieser Benutzer wurde nicht gefunden.';
  end if;

  if v_target_user = v_current_user then
    raise exception 'Du kannst keinen Chat mit dir selbst starten.';
  end if;

  -- Prüfen, ob bereits ein Einzelchat zwischen beiden existiert.
  select cm1.conversation_id
    into v_existing_conversation
  from public.conversation_members as cm1
  join public.conversation_members as cm2
    on cm2.conversation_id = cm1.conversation_id
  where cm1.user_id = v_current_user
    and cm2.user_id = v_target_user
    and (
      select count(*)
      from public.conversation_members as cm3
      where cm3.conversation_id = cm1.conversation_id
    ) = 2
  limit 1;

  if v_existing_conversation is not null then
    return v_existing_conversation;
  end if;

  -- Unterhaltung erstellen.
  insert into public.conversations (created_by)
  values (v_current_user)
  returning id into v_conversation_id;

  -- Beide Mitglieder atomar hinzufügen.
  insert into public.conversation_members (
    conversation_id,
    user_id
  )
  values
    (v_conversation_id, v_current_user),
    (v_conversation_id, v_target_user);

  return v_conversation_id;
end;
$$;

-- Die Funktion darf nur angemeldete Benutzer aufrufen.
revoke all on function public.create_direct_conversation(text)
  from public, anon;

grant execute on function public.create_direct_conversation(text)
  to authenticated;
