-- Pilot: requires 001 through 003. The catalogue keys are reviewed, never client-supplied inserts.
begin;
insert into af.festival(id,nombre) values
('resurrection-fest','Resurrection Fest Estrella Galicia'),
('leyendas-del-rock','Leyendas del Rock'),
('zurbaran-fest','Zurbaran Fest'),
('vendaval-fest','Vendaval Fest'),
('rockstadt-extreme-fest','Rockstadt Extreme Fest'),
('aupa-lumbreiras-the-return','Aúpa Lumbreiras!! The Return'),
('sun-thunder-fest','Sun & Thunder Fest'),
('karm-ygeddon-metal-festival','Karmøygeddon Metal Festival'),
('graspop-metal-meeting','Graspop Metal Meeting'),
('hellfest','Hellfest'),
('roadburn','Roadburn Festival'),
('copenhell','Copenhell'),
('z-live','Z! Live'),
('wacken-open-air','Wacken Open Air')
on conflict do nothing;
insert into af.edicion(id,festival_id,zona,inicio,fin,estado) values
('resurrection-fest-2026','resurrection-fest','Europe/Madrid','2026-07-01','2026-07-04','historica'),
('leyendas-del-rock-2026','leyendas-del-rock','Europe/Madrid','2026-08-05','2026-08-08','historica'),
('zurbaran-fest-2026','zurbaran-fest','Europe/Madrid','2026-07-09','2026-07-11','historica'),
('vendaval-fest-2026','vendaval-fest','Europe/Madrid','2026-07-24','2026-07-25','historica'),
('rockstadt-extreme-fest-2026','rockstadt-extreme-fest','Europe/Bucharest','2026-07-27','2026-07-31','historica'),
('aupa-lumbreiras-the-return-2026','aupa-lumbreiras-the-return','Europe/Madrid','2026-08-13','2026-08-15','historica'),
('sun-thunder-fest-2026','sun-thunder-fest','Europe/Madrid','2026-08-27','2026-08-29','historica'),
('karm-ygeddon-metal-festival-2027','karm-ygeddon-metal-festival','Europe/Oslo','2027-04-29','2027-05-01','actual'),
('resurrection-fest-2027','resurrection-fest','Europe/Madrid','2027-06-30','2027-07-03','actual'),
('graspop-metal-meeting-2027','graspop-metal-meeting','Europe/Brussels','2027-06-17','2027-06-20','actual'),
('hellfest-2027','hellfest','Europe/Paris','2027-06-17','2027-06-20','actual'),
('roadburn-2027','roadburn','Europe/Amsterdam','2027-04-15','2027-04-18','actual'),
('copenhell-2027','copenhell','Europe/Copenhagen','2027-06-23','2027-06-26','actual'),
('leyendas-del-rock-2027','leyendas-del-rock','Europe/Madrid','2027-08-11','2027-08-14','actual'),
('z-live-2027','z-live','Europe/Madrid','2027-06-17','2027-06-19','actual'),
('wacken-open-air-2027','wacken-open-air','Europe/Berlin','2027-07-28','2027-07-31','actual')
on conflict do nothing;

-- Never send a friend's checkpoint to the device. Read current selections only after permission checks.
create function af.plan_visible(t uuid,e text) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare s jsonb;
begin
  if not coalesce(af.lee_agenda(t,e),false) then return null; end if;
  select seleccion into s from af.privacidad where usuario_id=t;
  return jsonb_build_object(
    'ids',coalesce((select jsonb_agg(distinct v) from jsonb_array_elements((s->>('af_'||e||'_favorites'))::jsonb) v
      where jsonb_typeof(v)='string' and length(v::text)<=502),'[]'::jsonb),
    'announced',coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'name',left(i->>'name',400),'url',left(i->>'url',2000),'date',left(i->>'date',10),
      'stage',left(i->>'stage',400),'actId',left(i#>>'{link,actId}',500),
      'inactive', (i ? 'cancelled' or coalesce(i#>>'{link,suspended}','false')='true'))))
      from jsonb_array_elements((s->>'af_agenda_announced_v1')::jsonb->'items') i
      where i->>'editionId'=e and jsonb_typeof(i->'name')='string' and jsonb_typeof(i->'url')='string'),'[]'::jsonb)
  );
end $$;
revoke all on function af.plan_visible(uuid,text) from public,anon,authenticated,service_role;

create function public.af_social(accion text, ed text, persona uuid default null, valor text default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare
  yo_id uuid:=af.yo();
  yo_p af.privacidad%rowtype;
  lista jsonb;
begin
  if yo_id is null then raise exception 'Sin cuenta' using errcode='42501'; end if;
  if not exists(select from af.edicion where id=ed) then raise exception 'Edición no disponible'; end if;
  if accion<>'ver' then
    perform 1 from af.usuario where id in (yo_id,persona) order by id for update;
    if af.yo() is distinct from yo_id then raise exception 'Sin cuenta'; end if;
  end if;
  if accion in ('compartir','retirar','bloquear','denunciar','denunciar_bloquear')
    and (persona is null or not af.amigo_de(persona)) then raise exception 'Relación no disponible'; end if;
  case accion
    when 'ver' then null;
    when 'asistencia','bandas' then
      if valor is null or valor not in ('si','no') then raise exception 'Preferencia inválida'; end if;
      update af.privacidad set
        asistencia=case when accion='asistencia' then valor='si' else asistencia end,
        bandas=case when accion='bandas' then valor='si' else bandas end
        where usuario_id=yo_id;
    when 'estado' then
      if valor='ninguno' then
        delete from af.asistencia where usuario_id=yo_id and edicion_id=ed;
      elsif valor in ('voy','interesa') then
        insert into af.asistencia(usuario_id,edicion_id,opcion,visible) values(yo_id,ed,valor,true)
          on conflict(usuario_id,edicion_id) do update set opcion=excluded.opcion;
      else raise exception 'Estado inválido'; end if;
    when 'compartir' then
      insert into af.permiso_agenda(titular,lector,edicion_id) values(yo_id,persona,ed) on conflict do nothing;
    when 'retirar' then
      delete from af.permiso_agenda where titular=yo_id and lector=persona and edicion_id=ed;
    when 'bloquear','denunciar','denunciar_bloquear' then
      if accion<>'bloquear' then
        if valor is null or valor not in ('acoso','spam','suplantacion','otro') then raise exception 'Motivo inválido'; end if;
        insert into af.denuncia(autor,destino,motivo) values(yo_id,persona,valor);
      end if;
      if accion<>'denunciar' then perform af.bloquear(persona); end if;
    when 'desbloquear' then
      delete from af.bloqueo where autor=yo_id and destino=persona;
    else raise exception 'Acción desconocida';
  end case;
  select * into strict yo_p from af.privacidad where usuario_id=yo_id;
  select jsonb_agg(jsonb_build_object(
    'id',u.id,'alias',u.alias,
    'attendance',(select opcion from af.asistencia where usuario_id=u.id and edicion_id=ed and visible and p.asistencia),
    'sharing',exists(select from af.permiso_agenda where titular=yo_id and lector=u.id and edicion_id=ed),
    'plan',af.plan_visible(u.id,ed),
    'common',case when p.bandas and yo_p.bandas then
      (select coalesce(jsonb_agg(id_match),'[]'::jsonb) from (
        select coalesce(b->>'artistId',b#>>'{reference,artistId}') as id_match
        from jsonb_array_elements((yo_p.seleccion->>'af_followed_bands_v1')::jsonb) b
        intersect
        select coalesce(b->>'artistId',b#>>'{reference,artistId}')
        from jsonb_array_elements((p.seleccion->>'af_followed_bands_v1')::jsonb) b
      ) shared where length(id_match) between 1 and 300)
      else '[]'::jsonb end) order by u.alias,u.id)
    into lista from af.amistad a
    join af.usuario u on u.id=case when a.menor=yo_id then a.mayor else a.menor end
    join af.privacidad p on p.usuario_id=u.id
    where yo_id in (a.menor,a.mayor) and af.amigo_de(u.id);
  return jsonb_build_object('edition',ed,'attendanceVisible',yo_p.asistencia,'bandsVisible',yo_p.bandas,
    'attendance',(select opcion from af.asistencia where usuario_id=yo_id and edicion_id=ed),
    'friends',coalesce(lista,'[]'::jsonb),
    'blocked',coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'alias',u.alias))
      from af.bloqueo bl join af.usuario u on u.id=bl.destino where bl.autor=yo_id),'[]'::jsonb));
end $$;
revoke all on function public.af_social(text,text,uuid,text) from public, anon, service_role;
grant execute on function public.af_social(text,text,uuid,text) to authenticated;
notify pgrst,'reload schema';
commit;
