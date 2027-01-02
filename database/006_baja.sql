-- Apply once after 005. The only possible target is the verified JWT subject.
begin;
create function af.validar_identidad() returns trigger language plpgsql security definer
set search_path=pg_catalog as $$
begin
  if new.emisor='supabase' then
    perform 1 from auth.users where id=new.sujeto and deleted_at is null for key share;
    if not found then raise exception 'Cuenta no disponible' using errcode='42501'; end if;
  end if;
  return new;
end $$;
revoke all on function af.validar_identidad() from public, anon, authenticated;
create trigger validar_alta before insert or update on af.identidad
for each row execute function af.validar_identidad();

create function public.af_eliminar_cuenta(confirmacion text) returns boolean language plpgsql
security definer set search_path=pg_catalog as $$
declare
  sujeto_id uuid := auth.uid();
  perfil uuid;
begin
  if sujeto_id is null or confirmacion is distinct from 'ELIMINAR'
    or not exists(select from auth.sessions s where s.user_id=sujeto_id
      and s.id::text=auth.jwt()->>'session_id'
      and s.created_at between now()-interval '5 minutes' and now())
    or not exists(select from jsonb_array_elements(auth.jwt()->'amr') a
      where a->>'method'='otp' and (a->>'timestamp')::bigint between
      extract(epoch from now())-300 and extract(epoch from now())+5)
    then raise exception 'Confirma con un código reciente' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(sujeto_id::text,0));
  perform 1 from auth.users where id=sujeto_id and email_confirmed_at is not null
    and not is_anonymous and deleted_at is null for update;
  if not found then raise exception 'Cuenta no disponible' using errcode='42501'; end if;
  select usuario_id into perfil from af.identidad where emisor='supabase' and sujeto=sujeto_id for update;
  if perfil is not null then
    if exists(select from af.identidad where usuario_id=perfil and emisor<>'supabase') then
      raise exception 'Perfil con varias identidades'; end if;
    delete from af.participante where usuario_id=perfil or quedada_id in
      (select id from af.quedada where organizador=perfil);
    delete from af.quedada where organizador=perfil;
    delete from af.permiso_agenda where titular=perfil or lector=perfil;
    delete from af.amistad where menor=perfil or mayor=perfil;
    delete from af.invitacion where emisor=perfil or usada_por=perfil;
    delete from af.bloqueo where autor=perfil or destino=perfil;
    delete from af.denuncia where autor=perfil or destino=perfil;
    delete from af.privacidad where usuario_id=perfil;
    delete from af.agenda_actuacion where usuario_id=perfil;
    delete from af.agenda_anuncio where usuario_id=perfil;
    delete from af.asistencia where usuario_id=perfil;
    delete from af.sigue_edicion where usuario_id=perfil;
    delete from af.sigue_artista where usuario_id=perfil;
    delete from af.sigue_festival where usuario_id=perfil;
    delete from af.cambio where usuario_id=perfil;
    delete from af.operacion where usuario_id=perfil;
    delete from af.dispositivo where usuario_id=perfil;
    delete from af.identidad where usuario_id=perfil;
    delete from af.usuario where id=perfil;
  end if;
  delete from auth.users where id=sujeto_id;
  if not found then raise exception 'Baja incompleta'; end if;
  return true;
end $$;
revoke all on function public.af_eliminar_cuenta(text) from public, anon;
grant execute on function public.af_eliminar_cuenta(text) to authenticated;
commit;
