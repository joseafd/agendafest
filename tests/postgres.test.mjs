import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const home = '/usr/lib/postgresql';
const version = existsSync(home) && readdirSync(home).filter(v => Number(v) >= 15 && existsSync(join(home,v,'bin/initdb')))
  .sort((a,b) => Number(b)-Number(a))[0];
const bin = process.env.AF_PG_BIN || (version && join(home,version,'bin'));
const required = process.env.GITHUB_ACTIONS === 'true' || process.env.AF_REQUIRE_PG === '1';

test('PostgreSQL aislado: integridad, RLS y sincronización', {
  skip: !bin && !required ? 'Definir AF_PG_BIN en un sistema POSIX con PostgreSQL 15+' : false,
}, () => {
  if (!bin) throw Error('Se requiere PostgreSQL 15+ para verificar el esquema');
  const dir = mkdtempSync(join(tmpdir(), 'afpg-'));
  const data = join(dir,'data');
  const run = (name, args) => execFileSync(join(bin,name), args, {
    cwd: dir, encoding: 'utf8', env: { PATH: process.env.PATH, LC_ALL: 'C' }, timeout: 60000,
  });
  let started = false;
  try {
    console.log(run('postgres',['--version']).trim());
    run('initdb',['-D',data,'-U','trial_admin','--encoding=UTF8','--auth-local=trust','--auth-host=reject']);
    run('pg_ctl',['-D',data,'-l',join(dir,'pg.log'),'-o',"-c listen_addresses='' -k '"+dir+"' -c unix_socket_permissions=0700",'-w','start']);
    started = true;
    const script = fileURLToPath(new URL('../database/trial.sql',import.meta.url));
    console.log(run('psql',['-X','-q','-h',dir,'-U','trial_admin','-d','postgres','-v','ON_ERROR_STOP=1','-f',script]).trim());
  } finally {
    if (started) run('pg_ctl',['-D',data,'-m','fast','-w','stop']);
    rmSync(dir,{recursive:true,force:true});
  }
});
