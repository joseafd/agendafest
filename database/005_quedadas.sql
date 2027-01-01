-- Apply once after 004. Only expose the authenticated RPC.
begin;
alter table af.quedada add column duracion integer not null default 30 check(duracion between 5 and 180),
 add column pase varchar(500), add column referencia timestamptz;
create index citas_autor on af.quedada(organizador,hora);
create index citas_invitado on af.participante(usuario_id,quedada_id);

-- Friendship removal must invalidate old invitations even if users later reconnect.
create function af.separar_citas() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 delete from af.participante p using af.quedada q where q.id=p.quedada_id and
 (q.organizador,p.usuario_id) in ((old.menor,old.mayor),(old.mayor,old.menor));
 return old;
end $$;
revoke all on function af.separar_citas() from public,anon,authenticated,service_role;
create trigger separar_citas after delete on af.amistad for each row execute function af.separar_citas();

create function public.af_quedadas(accion text, datos jsonb default '{}')
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare
 me uuid:=af.yo();
 k uuid:=(datos->>'id')::uuid;
 invitados uuid[];
 momento timestamptz;
 sitio text;
 autor uuid;
begin
 if me is null then raise exception 'Sin cuenta' using errcode='42501'; end if;
 case accion
 when 'crear' then
   select array_agg(distinct v::uuid) into invitados from jsonb_array_elements_text(datos->'guests') v;
   sitio:=btrim(datos->>'place');
   momento:=(datos->>'time')::timestamptz;
   if k is null or coalesce(cardinality(invitados),0) not between 1 and 50
      or coalesce(length(sitio),0) not between 1 and 120 or not isfinite(momento)
      or not exists(select from af.edicion e where e.id=datos->>'edition'
        and (momento at time zone e.zona)::date between e.inicio and e.fin+1)
      then raise exception 'Quedada inválida'; end if;
   perform 1 from af.usuario where id=me or id=any(invitados) order by id for update;
   if exists(select from unnest(invitados) x where not af.amigo_de(x)) then raise exception 'Relación no disponible'; end if;
   insert into af.quedada(id,edicion_id,organizador,lugar,hora,nota,duracion,pase,referencia)
    values(k,datos->>'edition',me,sitio,momento,datos->>'note',(datos->>'minutes')::integer,
      datos->>'act',(datos->>'anchor')::timestamptz)
    on conflict(id) do nothing;
   if found then
     insert into af.participante(quedada_id,usuario_id) select k,x from unnest(invitados) x;
   elsif not exists(select from af.quedada where id=k and organizador=me and hora=momento and lugar=sitio
       and edicion_id=datos->>'edition' and estado='activa') then raise exception 'No disponible'; end if;
 when 'retirar' then
   update af.quedada set estado='retirada' where id=k and organizador=me;
   if not found then raise exception 'No disponible'; end if;
 when 'responder' then
   select organizador into autor from af.quedada where id=k and estado='activa' for update;
   if autor is null or not af.amigo_de(autor) or datos->>'answer' is null then raise exception 'No disponible'; end if;
   update af.participante set respuesta=datos->>'answer' where quedada_id=k and usuario_id=me;
   if not found then raise exception 'No disponible'; end if;
 when 'ver' then null;
 else raise exception 'Acción desconocida';
 end case;
 return (select coalesce(jsonb_agg(jsonb_build_object(
   'id',q.id,'edition',q.edicion_id,'time',q.hora,'place',q.lugar,'note',q.nota,
   'minutes',q.duracion,'act',q.pase,'anchor',q.referencia,'owner',q.organizador=me,
   'host',u.alias,'answer',(select respuesta from af.participante where quedada_id=q.id and usuario_id=me),
   'responses',case when q.organizador=me then coalesce((select jsonb_agg(jsonb_build_object(
      'alias',a.alias,'answer',p.respuesta) order by a.alias)
      from af.participante p join af.usuario a on a.id=p.usuario_id
      where p.quedada_id=q.id and af.amigo_de(a.id)),'[]'::jsonb) end
 ) order by q.hora,q.id),'[]'::jsonb)
 from af.quedada q join af.usuario u on u.id=q.organizador where q.estado='activa' and af.ve_cita(q.id));
end $$;
revoke all on function public.af_quedadas(text,jsonb) from public,anon,service_role;
grant execute on function public.af_quedadas(text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
