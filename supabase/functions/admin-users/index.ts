import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const MASTER_EMAIL = 'direto@gmail.com';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function removeUserStorageFolder(
  supabaseAdmin: ReturnType<typeof createClient>,
  bucket: string,
  folderPath: string
) {
  const { data: entries, error } = await supabaseAdmin.storage.from(bucket).list(folderPath, { limit: 1000 });
  if (error || !entries || entries.length === 0) return;

  const filesToRemove: string[] = [];
  for (const entry of entries) {
    const fullPath = `${folderPath}/${entry.name}`;
    if (entry.id === null) {
      // Subfolder
      await removeUserStorageFolder(supabaseAdmin, bucket, fullPath);
    } else {
      filesToRemove.push(fullPath);
    }
  }

  if (filesToRemove.length > 0) {
    await supabaseAdmin.storage.from(bucket).remove(filesToRemove);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: 'Configuração do Supabase ausente na Edge Function.' }, 500);
    }

    const authHeader = req.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return jsonResponse({ error: 'Token de autenticação não fornecido.' }, 401);
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: callerData, error: callerError } = await supabaseAdmin.auth.getUser(token);
    if (callerError || !callerData?.user) {
      return jsonResponse({ error: 'Sessão inválida ou expirada.' }, 401);
    }

    const caller = callerData.user;
    if (caller.email?.toLowerCase() !== MASTER_EMAIL) {
      return jsonResponse({ error: 'Acesso negado. Apenas o usuário Master pode acessar.' }, 403);
    }

    const body = await req.json().catch(() => ({}));
    const { action, userId, newPassword, email, password } = body as {
      action?: string;
      userId?: string;
      newPassword?: string;
      email?: string;
      password?: string;
    };

    if (action === 'list') {
      const allUsers = [];
      let page = 1;
      const perPage = 1000;

      while (true) {
        const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage });
        if (error) {
          return jsonResponse({ error: error.message }, 500);
        }
        const batch = data?.users ?? [];
        allUsers.push(...batch);
        if (batch.length < perPage) break;
        page += 1;
      }

      const formatted = allUsers
        .map((u) => ({
          id: u.id,
          email: u.email,
          created_at: u.created_at,
          last_sign_in_at: u.last_sign_in_at,
          email_confirmed_at: u.email_confirmed_at,
        }))
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      return jsonResponse({ total: formatted.length, users: formatted });
    }

    if (action === 'create_user') {
      const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      if (!cleanEmail || !cleanEmail.includes('@')) {
        return jsonResponse({ error: 'Informe um email válido.' }, 400);
      }
      if (!password || typeof password !== 'string' || password.length < 6) {
        return jsonResponse({ error: 'A senha deve ter pelo menos 6 caracteres.' }, 400);
      }

      const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
        email: cleanEmail,
        password,
        email_confirm: true,
      });

      if (error) {
        return jsonResponse({ error: error.message }, 400);
      }

      return jsonResponse({
        success: true,
        user: {
          id: created.user?.id,
          email: created.user?.email,
          created_at: created.user?.created_at,
          last_sign_in_at: created.user?.last_sign_in_at,
          email_confirmed_at: created.user?.email_confirmed_at,
        },
      });
    }

    if (action === 'update_password') {
      if (!userId) {
        return jsonResponse({ error: 'userId é obrigatório.' }, 400);
      }
      if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
        return jsonResponse({ error: 'A nova senha deve ter pelo menos 6 caracteres.' }, 400);
      }

      const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
        password: newPassword,
      });

      if (error) {
        return jsonResponse({ error: error.message }, 400);
      }

      return jsonResponse({ success: true });
    }

    if (action === 'delete_user') {
      if (!userId) {
        return jsonResponse({ error: 'userId é obrigatório.' }, 400);
      }
      if (userId === caller.id) {
        return jsonResponse({ error: 'Não é possível excluir o próprio usuário Master.' }, 400);
      }

      // 1. Remover fotos do usuário no Storage
      await removeUserStorageFolder(supabaseAdmin, 'fotos', userId);

      // 2. Remover registros do banco vinculados ao usuário (tabelas sem ON DELETE CASCADE em auth.users)
      for (const table of ['itens', 'locais', 'comodos', 'casas']) {
        const { error: delErr } = await supabaseAdmin.from(table).delete().eq('user_id', userId);
        if (delErr) {
          return jsonResponse({ error: `Erro ao limpar ${table}: ${delErr.message}` }, 500);
        }
      }

      // 3. Excluir usuário no Supabase Auth
      const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
      if (error) {
        return jsonResponse({ error: error.message }, 400);
      }

      return jsonResponse({ success: true });
    }

    return jsonResponse({ error: 'Ação inválida.' }, 400);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro interno inesperado.';
    return jsonResponse({ error: message }, 500);
  }
});
