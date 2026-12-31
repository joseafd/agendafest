import {expect,it,vi} from 'vitest';
import {emailAccess} from '../../src/services/emailAccess';

it('requires explicit signup, a fixed origin and a single code, stripping the URL before exchange',async()=>{
  const replace=vi.fn();
  const client={signInWithOtp:vi.fn(async()=>({error:null})),exchangeCodeForSession:vi.fn(async()=>{
    expect(replace).toHaveBeenCalledWith('https://trial.invalid/');
    return {error:null};
  })};
  expect(()=>emailAccess(client,'http://trial.invalid/')).toThrow();
  const access=emailAccess(client,'https://trial.invalid/');
  await access.request(' a@example.invalid ');
  expect(client.signInWithOtp).toHaveBeenCalledWith({email:'a@example.invalid',options:{
    emailRedirectTo:'https://trial.invalid/',shouldCreateUser:false,
  }});
  expect(await access.finish(new URL('https://else.invalid/?code=a'),replace)).toBe(false);
  expect(await access.finish(new URL('https://trial.invalid/?code=a&code=b'),replace)).toBe(false);
  replace.mockClear();
  expect(await access.finish(new URL('https://trial.invalid/?code=one'),replace)).toBe(true);
  expect(client.exchangeCodeForSession).toHaveBeenCalledExactlyOnceWith('one');
});
