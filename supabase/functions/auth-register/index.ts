import { withSupabase } from 'npm:@supabase/server@1';

const USERNAME_RE = /^[a-z0-9_.-]{3,30}$/;

export default {
  fetch: withSupabase({ auth: 'publishable' }, async (req, ctx) => {
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }

    let body: { username?: string; password?: string; displayName?: string };
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: 'JSON inválido' }, { status: 400 });
    }

    const username = (body.username ?? '').trim().toLowerCase();
    const password = body.password ?? '';
    const displayName = (body.displayName ?? '').trim() || username;

    if (!USERNAME_RE.test(username)) {
      return Response.json(
        { error: 'El usuario debe tener 3-30 caracteres (letras minúsculas, números, ., _ o -).' },
        { status: 400 },
      );
    }

    if (password.length < 6) {
      return Response.json(
        { error: 'La contraseña debe tener al menos 6 caracteres.' },
        { status: 400 },
      );
    }

    const { data: existing } = await ctx.supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('username', username)
      .maybeSingle();

    if (existing) {
      return Response.json({ error: 'Ese nombre de usuario ya está en uso.' }, { status: 409 });
    }

    const email = `${username}@users.internal`;
    const { data, error } = await ctx.supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { username, display_name: displayName },
    });

    if (error) {
      const status = error.message.toLowerCase().includes('already') ? 409 : 400;
      return Response.json({ error: error.message }, { status });
    }

    return Response.json({ id: data.user.id, username }, { status: 201 });
  }),
};
