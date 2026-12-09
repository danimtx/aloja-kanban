import { withSupabase } from 'npm:@supabase/server@1';

const USERNAME_RE = /^[a-z0-9_.-]{3,30}$/;

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }

    const {
      data: { user },
      error: userErr,
    } = await ctx.supabase.auth.getUser();

    if (userErr || !user) {
      return Response.json({ error: 'No autenticado' }, { status: 401 });
    }

    let body: { username?: string };
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: 'JSON inválido' }, { status: 400 });
    }

    const username = (body.username ?? '').trim().toLowerCase();
    if (!USERNAME_RE.test(username)) {
      return Response.json(
        { error: 'El usuario debe tener 3-30 caracteres (letras minúsculas, números, ., _ o -).' },
        { status: 400 },
      );
    }

    const { data: existing } = await ctx.supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('username', username)
      .neq('id', user.id)
      .maybeSingle();

    if (existing) {
      return Response.json({ error: 'Ese nombre de usuario ya está en uso.' }, { status: 409 });
    }

    const email = `${username}@users.internal`;
    const { error: authErr } = await ctx.supabaseAdmin.auth.admin.updateUserById(user.id, {
      email,
      email_confirm: true,
      user_metadata: { ...(user.user_metadata ?? {}), username },
    });

    if (authErr) {
      return Response.json({ error: authErr.message }, { status: 400 });
    }

    const { error: profErr } = await ctx.supabaseAdmin
      .from('profiles')
      .update({ username })
      .eq('id', user.id);

    if (profErr) {
      return Response.json({ error: profErr.message }, { status: 400 });
    }

    return Response.json({ username });
  }),
};
