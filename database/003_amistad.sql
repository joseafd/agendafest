-- Pilot only. Apply once after 002. Never expose the af schema via PostgREST.
begin;
create index invitacion_pendiente on af.invitacion(emisor,caduca)
 where not revocada and usada_por is null;

create function public.af_amigos(accion text default 'lista', dato text default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare
  propio uuid := af.yo();
  origen uuid;
  codigo text;
  nueva uuid;
  vista text;
begin
  if propio is null then raise exception 'Sin cuenta' using errcode='42501'; end if;
  case accion
    when 'lista' then null;
    when 'crear' then
      perform 1 from af.usuario where id=propio and activo for update;
      if not found or (select count(*) from af.invitacion where emisor=propio
          and not revocada and usada_por is null and caduca>clock_timestamp()) >= 10 then
        raise exception 'Invitación no disponible';
      end if;
      codigo := replace(gen_random_uuid()::text || gen_random_uuid()::text,'-','');
      insert into af.invitacion(emisor,resumen) values(propio,sha256(convert_to(codigo,'UTF8')))
        returning id into nueva;
    when 'revocar' then
      update af.invitacion set revocada=true where id=dato::uuid and emisor=propio and usada_por is null;
    when 'ver','aceptar','rechazar' then
      select i.emisor,u.alias into origen,vista from af.invitacion i join af.usuario u on u.id=i.emisor
        where i.resumen=sha256(convert_to(dato,'UTF8')) and i.emisor<>propio and u.activo
        and not i.revocada and i.usada_por is null and i.caduca>clock_timestamp()
        and not exists(select from af.bloqueo where (autor,destino) in ((propio,i.emisor),(i.emisor,propio)))
        for update of i;
      if not found then return jsonb_build_object('unavailable',true); end if;
      if accion='aceptar' then perform af.aceptar(dato);
      elsif accion='rechazar' then
        update af.invitacion set revocada=true where resumen=sha256(convert_to(dato,'UTF8'));
      end if;
    when 'eliminar' then
      if dato is null then raise exception 'Falta destinatario'; end if;
      perform 1 from af.usuario where id in (propio,dato::uuid) order by id for update;
      delete from af.amistad where menor=least(propio,dato::uuid) and mayor=greatest(propio,dato::uuid);
    else raise exception 'Acción desconocida';
  end case;
  return jsonb_build_object(
    'self',(select alias from af.usuario where id=propio),
    'preview',case when accion='ver' then vista end,
    'created',nueva,'token',codigo,
    'friends',coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'alias',u.alias) order by u.alias,u.id)
      from af.amistad a join af.usuario u on u.id=case when a.menor=propio then a.mayor else a.menor end
      where propio in (a.menor,a.mayor) and af.amigo_de(u.id)),'[]'::jsonb),
    'pending',coalesce((select jsonb_agg(jsonb_build_object('id',id,'expires',caduca) order by caduca desc)
      from af.invitacion where emisor=propio and not revocada and usada_por is null and caduca>clock_timestamp()),'[]'::jsonb)
  );
end $$;
revoke all on function public.af_amigos(text,text) from public, anon, service_role;
grant execute on function public.af_amigos(text,text) to authenticated;
notify pgrst,'reload schema';
commit;
