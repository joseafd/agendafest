-- PostgreSQL 15+. Run once as migration owner. Requires auth.uid() and role authenticated.
begin;
create schema af;
revoke all on schema af from public;
grant usage on schema af to authenticated;
alter default privileges in schema af revoke all on tables from public, authenticated;
set local search_path = af, pg_catalog;

create table festival(id text primary key, nombre text not null);
create table edicion(id text primary key, festival_id text not null references festival,
 zona text not null, inicio date, fin date, estado text not null, check(fin>=inicio));
create table escenario(edicion_id text references edicion, id text, nombre text not null, primary key(edicion_id,id));
create table artista(id text primary key, nombre text not null check(btrim(nombre)<>''
 and upper(btrim(nombre)) not in ('VERY SPECIAL GUEST','TBA','TBC')));
create table pais(codigo text primary key check(codigo ~ '^[A-Z]{2}$'), nombre_es text unique not null);
create table genero(id text primary key, nombre_es text unique not null check(nombre_es !~ '[,;]'));
create table artista_pais(artista_id text references artista, codigo text references pais, primary key(artista_id,codigo));
create table artista_genero(artista_id text references artista, posicion smallint check(posicion in (1,2)),
 genero_id text not null references genero, primary key(artista_id,posicion), unique(artista_id,genero_id));
create table aparicion(edicion_id text references edicion, id text, fuente text not null, texto text not null,
 artista_id text references artista, estado text not null, primary key(edicion_id,id));
create table actuacion(edicion_id text references edicion, id text, artista_id text not null references artista,
 jornada date, escenario_id text, inicio timestamptz, fin timestamptz, estado text not null, revision bigint not null default 1,
 primary key(edicion_id,id), foreign key(edicion_id,escenario_id) references escenario, check(fin is null or (inicio is not null and fin>inicio)));
create index on actuacion(edicion_id,jornada,inicio);
create table enlace_cartel(edicion_id text, aparicion_id text, actuacion_id text,
 primary key(edicion_id,aparicion_id,actuacion_id), foreign key(edicion_id,aparicion_id) references aparicion,
 foreign key(edicion_id,actuacion_id) references actuacion);

create table usuario(id uuid primary key default gen_random_uuid(), alias text not null, nombre text, avatar text,
 activo boolean not null default true);
create table identidad(emisor text, sujeto uuid, usuario_id uuid not null references usuario,
 primary key(emisor,sujeto), unique(usuario_id,emisor));
create table dispositivo(usuario_id uuid references usuario, id uuid, cursor_confirmado bigint not null default 0,
 actividad timestamptz not null default now(), primary key(usuario_id,id));
create table sigue_festival(usuario_id uuid references usuario, festival_id text references festival, primary key(usuario_id,festival_id));
create table sigue_edicion(usuario_id uuid references usuario, edicion_id text references edicion, primary key(usuario_id,edicion_id));
create table sigue_artista(usuario_id uuid references usuario, artista_id text references artista, primary key(usuario_id,artista_id));
create table preferido(usuario_id uuid primary key, festival_id text not null,
 foreign key(usuario_id,festival_id) references sigue_festival on delete cascade);
create table asistencia(usuario_id uuid references usuario, edicion_id text references edicion,
 opcion text not null check(opcion in ('voy','interesa')), visible boolean not null default true, primary key(usuario_id,edicion_id));
create table agenda_actuacion(usuario_id uuid references usuario, edicion_id text, actuacion_id text,
 primary key(usuario_id,edicion_id,actuacion_id), foreign key(edicion_id,actuacion_id) references actuacion);
create table agenda_anuncio(usuario_id uuid references usuario, edicion_id text, aparicion_id text,
 primary key(usuario_id,edicion_id,aparicion_id), foreign key(edicion_id,aparicion_id) references aparicion);
create table invitacion(id uuid primary key default gen_random_uuid(), emisor uuid not null references usuario,
 resumen bytea unique not null, caduca timestamptz not null default now()+interval '48 hours',
 usada_por uuid references usuario, revocada boolean not null default false, check(usada_por<>emisor));
create table amistad(menor uuid references usuario, mayor uuid references usuario, primary key(menor,mayor), check(menor<mayor));
create index on amistad(mayor);
create table bloqueo(autor uuid references usuario, destino uuid references usuario, primary key(autor,destino), check(autor<>destino));
create table denuncia(id uuid primary key default gen_random_uuid(), autor uuid not null references usuario,
 destino uuid not null references usuario, motivo text not null, check(autor<>destino));
create table privacidad(usuario_id uuid primary key references usuario, asistencia boolean not null default true,
 bandas boolean not null default true);
create table permiso_agenda(titular uuid references usuario, lector uuid references usuario, edicion_id text references edicion,
 primary key(titular,lector,edicion_id), check(titular<>lector));
create index on permiso_agenda(lector,edicion_id);
create table quedada(id uuid primary key default gen_random_uuid(), edicion_id text not null references edicion,
 organizador uuid not null references usuario, lugar text not null check(btrim(lugar)<>''), hora timestamptz not null,
 modalidad text not null default 'manual' check(modalidad in ('manual','antes','despues')),
 actuacion_id text, desfase interval, revision_horario bigint, nota varchar(240),
 estado text not null default 'activa' check(estado in ('activa','retirada')),
 foreign key(edicion_id,actuacion_id) references actuacion,
 check((modalidad='manual' and actuacion_id is null and desfase is null and revision_horario is null)
 or (modalidad<>'manual' and actuacion_id is not null and desfase is not null and revision_horario is not null)));
create table participante(quedada_id uuid references quedada, usuario_id uuid references usuario,
 respuesta text check(respuesta in ('voy','tarde','no_puedo')), primary key(quedada_id,usuario_id));
create index on participante(usuario_id);
create table operacion(usuario_id uuid, dispositivo_id uuid, id uuid, contenido jsonb not null, resultado bigint not null,
 primary key(usuario_id,dispositivo_id,id), foreign key(usuario_id,dispositivo_id) references dispositivo);
create table cambio(usuario_id uuid references usuario, secuencia bigint, entidad text not null, clave jsonb not null,
 revision bigint not null, accion text not null check(accion in ('guardar','quitar')), primary key(usuario_id,secuencia));
create index on cambio(usuario_id,entidad,clave,revision);

-- All helpers resolve the caller from the verified session. Keep af outside the exposed API schemas.
create function yo() returns uuid language sql stable security definer set search_path=pg_catalog as $$
 select u.id from af.identidad i join af.usuario u on u.id=i.usuario_id
 where i.emisor='supabase' and i.sujeto=auth.uid() and u.activo
$$;
create function amigos(a uuid,b uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select a is not null and b is not null and exists(select from af.amistad where menor=least(a,b) and mayor=greatest(a,b))
 and not exists(select from af.bloqueo where (autor,destino) in ((a,b),(b,a)))
 and (select count(*) from af.usuario where id in (a,b) and activo)=2
$$;
create function amigo_de(cliente uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select af.amigos(af.yo(),cliente)
$$;
create function lee_agenda(t uuid,e text) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select t=af.yo() or (af.amigo_de(t) and exists(select from af.permiso_agenda where titular=t and lector=af.yo() and edicion_id=e))
$$;
create function ve_asistencia(t uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select af.amigo_de(t) and coalesce((select asistencia from af.privacidad where usuario_id=t),true)
$$;
create function comun(t uuid,b text) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select af.amigo_de(t) and coalesce((select bandas from af.privacidad where usuario_id=t),true)
 and exists(select from af.sigue_artista where usuario_id=af.yo() and artista_id=b)
$$;
create function ve_cita(q uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select from af.quedada k where k.id=q and (k.organizador=af.yo() or
 (af.amigo_de(k.organizador) and exists(select from af.participante where quedada_id=q and usuario_id=af.yo()))))
$$;

create function aceptar(token text) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare receptor uuid:=af.yo(); origen uuid;
begin
 select emisor into origen from af.invitacion where resumen=sha256(convert_to(token,'UTF8'))
 and not revocada and usada_por is null and caduca>clock_timestamp() for update;
 if receptor is null or origen is null or origen=receptor then raise exception 'Invitación no disponible'; end if;
 perform 1 from af.usuario where id in (origen,receptor) order by id for update;
 if exists(select from af.bloqueo where (autor,destino) in ((origen,receptor),(receptor,origen)))
 or exists(select from af.usuario where id=origen and not activo) then raise exception 'Invitación no disponible'; end if;
 update af.invitacion set usada_por=receptor where resumen=sha256(convert_to(token,'UTF8')) and caduca>clock_timestamp();
 if not found then raise exception 'Invitación no disponible'; end if;
 insert into af.amistad values(least(origen,receptor),greatest(origen,receptor)) on conflict do nothing;
end $$;

create function bloquear(otro uuid) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare propio uuid:=af.yo();
begin
 if propio is null or not af.amigo_de(otro) then raise exception 'Relación no disponible'; end if;
 perform 1 from af.usuario where id in (propio,otro) order by id for update;
 insert into af.bloqueo values(propio,otro) on conflict do nothing;
 delete from af.amistad where menor=least(propio,otro) and mayor=greatest(propio,otro);
end $$;
create function retirar_permisos() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 delete from af.permiso_agenda where (titular,lector) in ((old.menor,old.mayor),(old.mayor,old.menor));
 return old;
end $$;
create trigger al_separar after delete on amistad for each row execute function retirar_permisos();

-- Idempotent schedule edits, including tombstones. Lock per owner before allocating the cursor.
create function editar_agenda(d uuid, op uuid, e text, acto text, base bigint, guardar boolean)
returns bigint language plpgsql security definer set search_path=pg_catalog as $$
declare propio uuid:=af.yo(); previo af.operacion; rev bigint; cursor_nuevo bigint;
 datos jsonb:=jsonb_build_array(e,acto,base,guardar); ref jsonb:=jsonb_build_array(e,acto);
begin
 perform 1 from af.usuario where id=propio and activo for update;
 if not found or guardar is null or not exists(select from af.dispositivo where usuario_id=propio and id=d)
 then raise exception 'Dispositivo no disponible'; end if;
 select * into previo from af.operacion where usuario_id=propio and dispositivo_id=d and id=op;
 if found then
   if previo.contenido<>datos then raise exception 'Operación reutilizada'; end if;
   return previo.resultado;
 end if;
 select coalesce(max(revision),0) into rev from af.cambio where usuario_id=propio and entidad='agenda' and clave=ref;
 if rev is distinct from base then raise exception 'Revisión obsoleta'; end if;
 if guardar then
   insert into af.agenda_actuacion values(propio,e,acto) on conflict do nothing;
 else
   delete from af.agenda_actuacion where usuario_id=propio and edicion_id=e and actuacion_id=acto;
   if not found then raise exception 'Selección ausente'; end if;
 end if;
 select coalesce(max(secuencia),0)+1 into cursor_nuevo from af.cambio where usuario_id=propio;
 insert into af.cambio values(propio,cursor_nuevo,'agenda',ref,rev+1,case when guardar then 'guardar' else 'quitar' end);
 insert into af.operacion values(propio,d,op,datos,rev+1);
 return rev+1;
end $$;

-- Deny by default, including future API grants on private tables.
do $$
declare t text;
begin
 for t in select tablename from pg_tables where schemaname='af' loop
   execute format('alter table af.%I enable row level security',t);
   execute format('revoke all on af.%I from public, authenticated',t);
 end loop;
 foreach t in array array['festival','edicion','escenario','artista','pais','genero','artista_pais','artista_genero','aparicion','actuacion','enlace_cartel'] loop
   execute format('grant select on af.%I to authenticated',t);
   execute format('create policy catalogo on af.%I for select to authenticated using (true)',t);
 end loop;
 foreach t in array array['dispositivo','sigue_festival','sigue_edicion','preferido','privacidad','cambio','operacion'] loop
   execute format('grant select on af.%I to authenticated',t);
   execute format('create policy propio on af.%I for select to authenticated using (usuario_id=af.yo())',t);
 end loop;
end $$;
grant select on usuario,asistencia,sigue_artista,agenda_actuacion,agenda_anuncio,amistad,permiso_agenda,quedada,participante to authenticated;
create policy perfil on usuario for select to authenticated using (id=yo() or amigo_de(id));
create policy asistencia_visible on asistencia for select to authenticated using (usuario_id=yo() or (visible and ve_asistencia(usuario_id)));
create policy intereses on sigue_artista for select to authenticated using (usuario_id=yo() or comun(usuario_id,artista_id));
create policy seleccion on agenda_actuacion for select to authenticated using (lee_agenda(usuario_id,edicion_id));
create policy anuncios on agenda_anuncio for select to authenticated using (lee_agenda(usuario_id,edicion_id));
create policy relaciones on amistad for select to authenticated using ((menor=yo() and amigo_de(mayor)) or (mayor=yo() and amigo_de(menor)));
create policy permisos on permiso_agenda for select to authenticated using (titular=yo() or (lector=yo() and amigo_de(titular)));
grant insert,delete on permiso_agenda to authenticated;
create policy compartir on permiso_agenda for insert to authenticated with check (titular=yo() and amigo_de(lector));
create policy retirar on permiso_agenda for delete to authenticated using (titular=yo());
create policy citas on quedada for select to authenticated using (ve_cita(id));
create policy respuestas on participante for select to authenticated using (ve_cita(quedada_id) and
 (usuario_id=yo() or (amigo_de(usuario_id) and exists(select from af.quedada q where q.id=quedada_id and q.organizador=yo()))));
grant update(respuesta) on participante to authenticated;
create policy responder on participante for update to authenticated using (usuario_id=yo() and ve_cita(quedada_id)
 and exists(select from af.quedada q where q.id=quedada_id and q.estado='activa'))
 with check (usuario_id=yo() and ve_cita(quedada_id));
grant update(hora,lugar,nota,estado) on quedada to authenticated;
create policy modificar on quedada for update to authenticated using (organizador=yo()) with check (organizador=yo());

revoke execute on all functions in schema af from public, authenticated;
grant execute on function yo(), amigo_de(uuid), lee_agenda(uuid,text), ve_asistencia(uuid),
 comun(uuid,text), ve_cita(uuid), aceptar(text), bloquear(uuid), editar_agenda(uuid,uuid,text,text,bigint,boolean) to authenticated;
commit;
