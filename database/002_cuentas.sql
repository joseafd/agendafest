-- Pilot checkpoint. Private, independent of social visibility and editorial tables.
begin;
alter table af.privacidad add column seleccion jsonb not null default '{}',
  add column version_seleccion bigint not null default 0;

create function public.af_cuenta(base bigint default null, cambios jsonb default null)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  sujeto_id uuid := auth.uid();
  perfil uuid;
  actual jsonb;
  rev bigint;
  k text;
  v text;
begin
  if sujeto_id is null or not exists (
    select from auth.users u where u.id=sujeto_id and u.email_confirmed_at is not null
      and not u.is_anonymous and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())
  ) then raise exception 'Se requiere una cuenta verificada' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(sujeto_id::text,0));
  select usuario_id into perfil from af.identidad where emisor='supabase' and sujeto=sujeto_id;
  if perfil is null then
    insert into af.usuario(alias) values ('Asistente '||left(gen_random_uuid()::text,8)) returning id into perfil;
    insert into af.identidad(emisor,sujeto,usuario_id) values ('supabase',sujeto_id,perfil);
  end if;
  if af.yo() is distinct from perfil then raise exception 'Cuenta inactiva' using errcode='42501'; end if;
  insert into af.privacidad(usuario_id,asistencia,bandas) values(perfil,false,false) on conflict do nothing;
  select seleccion,version_seleccion into actual,rev from af.privacidad where usuario_id=perfil for update;
  if cambios is not null and base=rev then
    if jsonb_typeof(cambios)<>'object' or octet_length(cambios::text)>524288 then raise exception 'Selección inválida'; end if;
    for k,v in select * from jsonb_each_text(cambios) loop
      if length(k)>200 or k !~ '^af_(followed_festivals|explicit_followed_editions|preferred_festival|followed_bands_v1|agenda_announced_v1|[A-Za-z0-9._:-]+_favorites)$'
        or jsonb_typeof(cambios->k)<>'string' or v='' then raise exception 'Clave inválida'; end if;
      if k='af_preferred_festival' then
        if length(v)>200 then raise exception 'Festival inválido'; end if;
      elsif k='af_agenda_announced_v1' then
        if (v::jsonb->'version') is distinct from '1'::jsonb or jsonb_typeof(v::jsonb->'items') is distinct from 'array' then raise exception 'Agenda inválida'; end if;
      elsif jsonb_typeof(v::jsonb)<>'array' then raise exception 'Lista inválida';
      end if;
    end loop;
    if actual<>cambios then
      rev:=rev+1;
      actual:=cambios;
      update af.privacidad set seleccion=actual,version_seleccion=rev where usuario_id=perfil;
    end if;
  end if;
  return jsonb_build_object('owner',sujeto_id,'version',rev,'data',actual);
end $$;
revoke all on function public.af_cuenta(bigint,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.af_cuenta(bigint,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
