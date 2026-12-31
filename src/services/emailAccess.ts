// Inject only a configured PKCE client. No provider or external account is activated here.
interface EmailClient {
  signInWithOtp(options: {email: string; options: {emailRedirectTo:string; shouldCreateUser:boolean}}): Promise<{error:unknown}>;
  exchangeCodeForSession(code:string): Promise<{error:unknown}>;
}

export function emailAccess(auth: EmailClient, site: string) {
  const root = new URL(site);
  if (root.protocol !== 'https:' || root.pathname !== '/' || root.username || root.password || root.search || root.hash) {
    throw Error('Invalid configured return URL');
  }
  return {
    async request(email:string, createAccount = false) {
      const result = await auth.signInWithOtp({email:email.trim(),options:{
        emailRedirectTo:root.href, shouldCreateUser:createAccount === true,
      }});
      return !result.error;
    },
    async finish(url:URL, replace:(clean:string)=>void) {
      if (url.origin !== root.origin || url.pathname !== '/' || !url.searchParams.has('code')) return false;
      const codes = url.searchParams.getAll('code');
      replace(root.href);
      if (codes.length !== 1 || !codes[0] || url.searchParams.has('error')) return false;
      const result = await auth.exchangeCodeForSession(codes[0]);
      return !result.error;
    },
  };
}
