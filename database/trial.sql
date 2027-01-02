-- Only for an empty disposable cluster. A test setting replaces the verified JWT subject.
create role authenticated nologin;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('trial.subject',true),'')::uuid
$$;
\ir 001_piloto.sql
set search_path=af,pg_catalog;
set plpgsql.check_asserts=on;
insert into festival values('f','Festival ficticio');
insert into edicion(id,festival_id,zona,estado) values('26','f','Europe/Madrid','historica'),('27','f','Europe/Madrid','actual');
insert into artista values('x','Banda'),('y','Banda');
insert into genero values('g','Rock'),('h','Metal'),('i','Punk');
insert into artista_genero values('x',1,'g'),('x',2,'h');
insert into escenario values('26','s','Principal');
insert into actuacion(edicion_id,id,artista_id,estado) values('27','a','x','vigente'),('27','b','x','vigente'),('26','a','y','vigente');
insert into usuario(id,alias) values('00000000-0000-0000-0000-0000000000A1','Ana'),('00000000-0000-0000-0000-0000000000B1','Luis'),('00000000-0000-0000-0000-0000000000C1','Eva');
insert into identidad select 'supabase',id,id from usuario;
insert into dispositivo(usuario_id,id) values('00000000-0000-0000-0000-0000000000A1','00000000-0000-0000-0000-0000000000D1'),('00000000-0000-0000-0000-0000000000A1','00000000-0000-0000-0000-0000000000D2');
insert into invitacion(emisor,resumen) values('00000000-0000-0000-0000-0000000000A1',sha256(convert_to('prueba','UTF8')));
insert into asistencia values('00000000-0000-0000-0000-0000000000A1','27','voy',true);
insert into sigue_artista values('00000000-0000-0000-0000-0000000000A1','x'),('00000000-0000-0000-0000-0000000000B1','x'),('00000000-0000-0000-0000-0000000000A1','y');
insert into quedada(id,edicion_id,organizador,lugar,hora) values('00000000-0000-0000-0000-0000000000F1','27','00000000-0000-0000-0000-0000000000A1','Puerta',now());
insert into participante values('00000000-0000-0000-0000-0000000000F1','00000000-0000-0000-0000-0000000000B1',null);

do $$begin
 assert not exists(select from pg_class where relnamespace='af'::regnamespace and relkind='r' and not relrowsecurity);
 begin insert into artista_genero values('x',3,'i'); assert false; exception when check_violation then null; end;
 begin insert into artista values('v','VERY SPECIAL GUEST'); assert false; exception when check_violation then null; end;
 begin update actuacion set escenario_id='s' where edicion_id='27'; assert false; exception when foreign_key_violation then null; end;
 begin insert into actuacion(edicion_id,id,artista_id,estado,inicio,fin) values('27','z','x','vigente',now(),now()); assert false; exception when check_violation then null; end;
end$$;
set role authenticated;
do $$begin
 assert (select count(*)=0 from usuario);
 begin perform * from identidad; assert false; exception when insufficient_privilege then null; end;
end$$;
set trial.subject='00000000-0000-0000-0000-0000000000A1';
do $$begin
 assert editar_agenda('00000000-0000-0000-0000-0000000000D1','00000000-0000-0000-0000-0000000000E1','27','a',0,true)=1;
 assert editar_agenda('00000000-0000-0000-0000-0000000000D1','00000000-0000-0000-0000-0000000000E1','27','a',0,true)=1;
 assert (select count(*)=1 from cambio);
 begin perform editar_agenda('00000000-0000-0000-0000-0000000000D1','00000000-0000-0000-0000-0000000000E1','27','b',0,true); assert false; exception when raise_exception then assert sqlerrm='Operación reutilizada'; end;
 assert editar_agenda('00000000-0000-0000-0000-0000000000D2','00000000-0000-0000-0000-0000000000E2','27','b',0,true)=1;
 assert editar_agenda('00000000-0000-0000-0000-0000000000D2','00000000-0000-0000-0000-0000000000E3','26','a',0,true)=1;
 assert editar_agenda('00000000-0000-0000-0000-0000000000D1','00000000-0000-0000-0000-0000000000E4','27','a',1,false)=2;
 begin perform editar_agenda('00000000-0000-0000-0000-0000000000D2','00000000-0000-0000-0000-0000000000E5','27','a',1,true); assert false; exception when raise_exception then assert sqlerrm='Revisión obsoleta'; end;
 assert (select count(*)=2 from agenda_actuacion);
 assert (select count(*)=4 from cambio);
end$$;
set trial.subject='00000000-0000-0000-0000-0000000000B1';
select aceptar('prueba');
do $$begin
 assert (select count(*)=1 from asistencia);
 assert (select count(*)=1 from sigue_artista where usuario_id='00000000-0000-0000-0000-0000000000A1');
 assert not exists(select from agenda_actuacion);
 begin insert into permiso_agenda values('00000000-0000-0000-0000-0000000000A1','00000000-0000-0000-0000-0000000000B1','27'); assert false; exception when insufficient_privilege then null; end;
 update quedada set lugar='Cambiado'; assert not found;
 update participante set respuesta='voy'; assert found;
end$$;
set trial.subject='00000000-0000-0000-0000-0000000000A1';
insert into permiso_agenda values('00000000-0000-0000-0000-0000000000A1','00000000-0000-0000-0000-0000000000B1','27');
do $$begin
 assert (select respuesta='voy' from participante);
 update participante set respuesta='tarde'; assert not found;
end$$;
set trial.subject='00000000-0000-0000-0000-0000000000B1';
do $$begin
 assert (select count(*)=1 from agenda_actuacion);
 assert (select actuacion_id='b' and edicion_id='27' from agenda_actuacion);
 assert not exists(select from operacion);
end$$;
set trial.subject='00000000-0000-0000-0000-0000000000C1';
do $$begin
 begin perform aceptar('prueba'); assert false; exception when raise_exception then assert sqlerrm='Invitación no disponible'; end;
 assert not exists(select from agenda_actuacion);
 assert not exists(select from participante);
 assert not exists(select from quedada);
 assert not exists(select from asistencia);
 assert not exists(select from amistad);
 assert not exists(select from sigue_artista);
 begin perform editar_agenda('00000000-0000-0000-0000-0000000000D1','00000000-0000-0000-0000-0000000000E6','27','b',1,false); assert false; exception when raise_exception then assert sqlerrm='Dispositivo no disponible'; end;
end$$;
set trial.subject='00000000-0000-0000-0000-0000000000A1';
delete from permiso_agenda;
set trial.subject='00000000-0000-0000-0000-0000000000B1';
do $$begin assert not exists(select from agenda_actuacion); end$$;
set trial.subject='00000000-0000-0000-0000-0000000000A1';
insert into permiso_agenda values('00000000-0000-0000-0000-0000000000A1','00000000-0000-0000-0000-0000000000B1','27');
select bloquear('00000000-0000-0000-0000-0000000000B1');
set trial.subject='00000000-0000-0000-0000-0000000000B1';
do $$begin
 assert not exists(select from agenda_actuacion);
 assert not exists(select from quedada);
 assert not exists(select from asistencia);
 update participante set respuesta='tarde'; assert not found;
end$$;
reset role;
do $$begin assert not exists(select from permiso_agenda); end$$;
select count(*) as tablas_con_rlS from pg_class where relnamespace='af'::regnamespace and relkind='r' and relrowsecurity;

create role anon nologin;
create role service_role nologin;
\ir 003_amistad.sql
set role authenticated;
do $$
declare
  a constant text:='00000000-0000-0000-0000-0000000000a1';
  b constant text:='00000000-0000-0000-0000-0000000000b1';
  c constant text:='00000000-0000-0000-0000-0000000000c1';
  invite jsonb;
  token text;
begin
  assert not has_function_privilege('anon','public.af_amigos(text,text)','execute');
  perform set_config('trial.subject',a,true);
  invite:=public.af_amigos('crear');
  token:=invite->>'token';
  assert length(token)=64 and public.af_amigos()->>'token' is null;
  assert public.af_amigos('ver',token)->>'unavailable'='true';
  perform set_config('trial.subject',b,true);
  assert public.af_amigos('aceptar',token)->>'unavailable'='true';
  perform set_config('trial.subject',c,true);
  perform public.af_amigos('revocar',invite->>'created');
  assert public.af_amigos('ver',token)->>'preview'='Ana';
  assert public.af_amigos()->'friends'='[]'::jsonb;
  perform public.af_amigos('rechazar',token);
  assert public.af_amigos('aceptar',token)->>'unavailable'='true';
  invite:=public.af_amigos('crear');
  perform public.af_amigos('revocar',invite->>'created');
  perform set_config('trial.subject',a,true);
  assert public.af_amigos('aceptar',invite->>'token')->>'unavailable'='true';
  token:=public.af_amigos('crear')->>'token';
  perform set_config('trial.subject',c,true);
  assert public.af_amigos('aceptar',token)#>>'{friends,0,alias}'='Ana';
  assert public.af_amigos('aceptar',token)->>'unavailable'='true';
  assert not af.lee_agenda(a::uuid,'27');
  insert into permiso_agenda values(c::uuid,a::uuid,'27');
  perform set_config('trial.subject',a,true);
  assert af.lee_agenda(c::uuid,'27');
  assert public.af_amigos('eliminar',c)->'friends'='[]'::jsonb;
  assert not af.lee_agenda(c::uuid,'27');
  assert not exists(select from permiso_agenda);
end $$;
reset role;

-- Disposable server only. 002 adds the private checkpoint used by 004.
\ir 002_cuentas.sql
\ir 004_social.sql
insert into af.privacidad(usuario_id,asistencia,bandas) select id,false,false from af.usuario on conflict do nothing;
update af.privacidad set seleccion=jsonb_build_object(
 'af_27_favorites','["a","b"]','af_26_favorites','["private"]',
 'af_followed_bands_v1','[{"artistId":"x"},{"artistId":"y"}]',
 'af_agenda_announced_v1','{"items":[{"name":"Banda","url":"https://example.org/a","editionId":"27","savedAt":100},{"name":"private","url":"https://example.org/b","editionId":"26"}]}')
 where usuario_id=(select id from af.usuario where alias='Ana');
update af.privacidad set seleccion=jsonb_build_object('af_followed_bands_v1','[{"artistId":"x"}]') where usuario_id=(select id from af.usuario where alias='Eva');
set role authenticated;
do $$
declare
 a constant uuid:='00000000-0000-0000-0000-0000000000a1';
 c constant uuid:='00000000-0000-0000-0000-0000000000c1';
 b constant uuid:='00000000-0000-0000-0000-0000000000b1';
 t text;
 r jsonb;
begin
 assert not has_function_privilege('anon','public.af_social(text,text,uuid,text)','execute');
 assert not has_function_privilege('authenticated','af.plan_visible(uuid,text)','execute');
 perform set_config('trial.subject',a::text,true);
 t:=public.af_amigos('crear')->>'token';
 perform set_config('trial.subject',c::text,true);
 perform public.af_amigos('aceptar',t);
 assert public.af_social('ver','27')#>>'{friends,0,plan}' is null;
 perform public.af_social('bandas','27',null,'si');
 perform set_config('trial.subject',a::text,true);
 perform public.af_social('estado','27',null,'interesa');
 perform public.af_social('bandas','27',null,'si');
 assert public.af_social('compartir','27',c)#>>'{friends,0,sharing}'='true';
 assert public.af_social('ver','27')#>>'{friends,0,plan}' is null;
 perform set_config('trial.subject',c::text,true);
 r:=public.af_social('ver','27')#>'{friends,0}';
 assert r->>'attendance' is null;
 assert r->'common'='["x"]'::jsonb;
 assert r#>'{plan,ids}'='["a","b"]'::jsonb;
 assert r#>>'{plan,announced,0,name}'='Banda';
 assert r::text not like '%private%' and r::text not like '%savedAt%';
 assert public.af_social('ver','26')#>>'{friends,0,plan}' is null;
 perform set_config('trial.subject',b::text,true);
 assert public.af_social('ver','27')->'friends'='[]'::jsonb;
 begin perform public.af_social('compartir','27',a); assert false; exception when raise_exception then null; end;
 perform set_config('trial.subject',a::text,true);
 perform public.af_social('asistencia','27',null,'si');
 perform public.af_social('retirar','27',c);
 perform set_config('trial.subject',c::text,true);
 r:=public.af_social('ver','27')#>'{friends,0}';
 assert r->>'attendance'='interesa' and r->>'plan' is null;
 perform public.af_social('compartir','27',a);
 assert public.af_social('denunciar_bloquear','27',a,'spam')->'friends'='[]'::jsonb;
 assert public.af_social('desbloquear','27',a)->'friends'='[]'::jsonb;
 assert not exists(select from permiso_agenda);
end $$;
reset role;
do $$begin assert (select count(*)=1 from af.denuncia where motivo='spam'); end$$;

\ir 005_quedadas.sql
set role authenticated;
do $$
declare
 a constant uuid:='00000000-0000-0000-0000-0000000000a1';
 c constant uuid:='00000000-0000-0000-0000-0000000000c1';
 b constant uuid:='00000000-0000-0000-0000-0000000000b1';
 k uuid:=gen_random_uuid();
 t text;
 d jsonb:=jsonb_build_object('id',k,'edition','roadburn-2027','place','Puerta oeste',
 'time','2027-04-15T16:30:00Z','minutes',30,'guests',jsonb_build_array(c));
begin
 assert not has_function_privilege('anon','public.af_quedadas(text,jsonb)','execute');
 perform set_config('trial.subject',a::text,true);
 t:=public.af_amigos('crear')->>'token';
 perform set_config('trial.subject',c::text,true);
 perform public.af_amigos('aceptar',t);
 perform set_config('trial.subject',a::text,true);
 perform public.af_quedadas('crear',d);
 perform public.af_quedadas('crear',d);
 assert (select count(*)=1 from af.quedada where id=k);
 perform set_config('trial.subject',b::text,true);
 assert not (public.af_quedadas('ver') @> jsonb_build_array(jsonb_build_object('id',k)));
 begin perform public.af_quedadas('responder',d||'{"answer":"voy"}'); assert false; exception when raise_exception then null; end;
 perform set_config('trial.subject',c::text,true);
 assert public.af_quedadas('responder',d||'{"answer":"voy"}')#>>'{0,answer}'='voy';
 assert public.af_quedadas('responder',d||'{"answer":"no_puedo"}')#>>'{0,answer}'='no_puedo';
 begin perform public.af_quedadas('retirar',d); assert false; exception when raise_exception then null; end;
 perform set_config('trial.subject',a::text,true);
 perform public.af_quedadas('retirar',d);
 perform public.af_quedadas('crear',d||jsonb_build_object('id',gen_random_uuid()));
 perform public.af_amigos('eliminar',c::text);
 perform set_config('trial.subject',c::text,true);
 assert public.af_quedadas('ver')='[]'::jsonb;
 begin perform public.af_quedadas('responder',d||'{"answer":"voy"}'); assert false; exception when raise_exception then null; end;
end$$;
reset role;

create table auth.users(id uuid primary key,email_confirmed_at timestamptz default now(),
 is_anonymous boolean default false, deleted_at timestamptz, banned_until timestamptz);
create table auth.sessions(id uuid primary key,user_id uuid references auth.users on delete cascade,created_at timestamptz default now());
create function auth.jwt() returns jsonb language sql stable as $$
 select current_setting('trial.claims',true)::jsonb
$$;
insert into auth.users(id) select sujeto from af.identidad;
insert into auth.sessions(id,user_id) select id,id from auth.users;
\ir 006_baja.sql
insert into af.denuncia(autor,destino,motivo)
 select a.id,b.id,'otro' from af.usuario a cross join af.usuario b
 where (a.alias,b.alias) in (('Ana','Eva'),('Eva','Ana'),('Eva','Luis'));
insert into af.bloqueo(autor,destino)
 select a.id,b.id from af.usuario a cross join af.usuario b
 where (a.alias,b.alias) in (('Ana','Luis'),('Luis','Ana'),('Luis','Eva'))
 on conflict do nothing;
do $$begin
 assert (select count(*)=3 from af.denuncia where motivo='otro');
end$$;
do $$begin assert not has_function_privilege('anon','public.af_eliminar_cuenta(text)','execute');end$$;
set role authenticated;
do $$
declare
 a constant uuid:='00000000-0000-0000-0000-0000000000a1';
 c constant uuid:='00000000-0000-0000-0000-0000000000c1';
 claims jsonb:=jsonb_build_object('session_id',a,'amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',floor(extract(epoch from now())))));
begin
 perform set_config('trial.subject',a::text,true);
 perform set_config('trial.claims',jsonb_set(claims,'{amr,0,timestamp}','0')::text,true);
 begin perform public.af_eliminar_cuenta('ELIMINAR');assert false;exception when insufficient_privilege then null;end;
 perform set_config('trial.claims',jsonb_set(claims,'{session_id}',to_jsonb(c))::text,true);
 begin perform public.af_eliminar_cuenta('ELIMINAR');assert false;exception when insufficient_privilege then null;end;
 perform set_config('trial.claims',claims::text,true);
 begin perform public.af_eliminar_cuenta(null);assert false;exception when insufficient_privilege then null;end;
 assert public.af_eliminar_cuenta('ELIMINAR');
 begin perform public.af_cuenta();assert false;exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$begin
 assert not exists(select from auth.users where id='00000000-0000-0000-0000-0000000000a1');
 assert not exists(select from af.usuario where alias='Ana');
 assert (select count(*)=1 from af.denuncia where motivo='otro');
 assert exists(select from af.denuncia d join af.usuario a on d.autor=a.id join af.usuario b on d.destino=b.id
   where a.alias='Eva' and b.alias='Luis' and d.motivo='otro');
 assert exists(select from af.bloqueo d join af.usuario a on d.autor=a.id join af.usuario b on d.destino=b.id
   where a.alias='Luis' and b.alias='Eva');
 assert exists(select from af.usuario where alias='Eva');
 assert exists(select from auth.users where id='00000000-0000-0000-0000-0000000000c1');
end$$;
