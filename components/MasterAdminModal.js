'use client';

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { IconDelete } from './Icons';

export const MASTER_EMAIL = 'direto@gmail.com';

export function isMasterUser(user) {
  return Boolean(user?.email && user.email.toLowerCase() === MASTER_EMAIL);
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export default function MasterAdminModal({ isOpen, onClose, currentUser }) {
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [filter, setFilter] = useState('');

  // Password change state
  const [passwordTarget, setPasswordTarget] = useState(null); // { id, email }
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Delete confirm state
  const [deleteTarget, setDeleteTarget] = useState(null); // { id, email }
  const [deleting, setDeleting] = useState(false);

  // Create user state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createEmail, setCreateEmail] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [creatingUser, setCreatingUser] = useState(false);

  const invokeAdmin = useCallback(async (payload) => {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) {
      throw new Error('Sessão expirada. Faça login novamente.');
    }

    const { data, error: fnError } = await supabase.functions.invoke('smooth-function', {
      body: payload,
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (fnError) {
      // Tentar extrair mensagem de erro retornada pela Edge Function
      let msg = fnError.message || 'Erro ao chamar função smooth-function.';
      try {
        if (fnError.context && typeof fnError.context.json === 'function') {
          const errBody = await fnError.context.json();
          if (errBody?.error) msg = errBody.error;
        }
      } catch {
        // Ignora erro ao parsear contexto
      }
      throw new Error(msg);
    }

    if (data?.error) {
      throw new Error(data.error);
    }

    return data;
  }, []);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await invokeAdmin({ action: 'list' });
      setUsers(res.users || []);
      setTotal(res.total ?? (res.users?.length || 0));
    } catch (err) {
      setError(err.message || 'Erro ao carregar usuários.');
    } finally {
      setLoading(false);
    }
  }, [invokeAdmin]);

  useEffect(() => {
    if (isOpen && isMasterUser(currentUser)) {
      setSuccessMsg('');
      setError('');
      setPasswordTarget(null);
      setDeleteTarget(null);
      setShowCreateForm(false);
      setCreateEmail('');
      setCreatePassword('');
      loadUsers();
    }
  }, [isOpen, currentUser, loadUsers]);

  if (!isOpen || !isMasterUser(currentUser)) return null;

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    if (!passwordTarget) return;
    if (newPassword.length < 6) {
      setError('A nova senha deve ter pelo menos 6 caracteres.');
      return;
    }

    setSavingPassword(true);
    setError('');
    setSuccessMsg('');
    try {
      await invokeAdmin({
        action: 'update_password',
        userId: passwordTarget.id,
        newPassword,
      });
      setSuccessMsg(`Senha de ${passwordTarget.email} alterada com sucesso.`);
      setPasswordTarget(null);
      setNewPassword('');
    } catch (err) {
      setError(err.message || 'Erro ao alterar senha.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    const cleanEmail = createEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Informe um email válido.');
      return;
    }
    if (createPassword.length < 6) {
      setError('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    setCreatingUser(true);
    setError('');
    setSuccessMsg('');
    try {
      await invokeAdmin({
        action: 'create_user',
        email: cleanEmail,
        password: createPassword,
      });
      setSuccessMsg(`Usuário ${cleanEmail} criado com sucesso.`);
      setShowCreateForm(false);
      setCreateEmail('');
      setCreatePassword('');
      await loadUsers();
    } catch (err) {
      setError(err.message || 'Erro ao criar usuário.');
    } finally {
      setCreatingUser(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    setSuccessMsg('');
    try {
      await invokeAdmin({
        action: 'delete_user',
        userId: deleteTarget.id,
      });
      setSuccessMsg(`Usuário ${deleteTarget.email} excluído.`);
      setDeleteTarget(null);
      await loadUsers();
    } catch (err) {
      setError(err.message || 'Erro ao excluir usuário.');
    } finally {
      setDeleting(false);
    }
  };

  const filteredUsers = filter.trim()
    ? users.filter((u) => (u.email || '').toLowerCase().includes(filter.trim().toLowerCase()))
    : users;

  return (
    <div className="confirm-overlay" onClick={onClose} style={{ zIndex: 3500 }}>
      <div
        className="confirm-dialog"
        onClick={(e) => e.stopPropagation()}
        style={{
          textAlign: 'left',
          width: '95%',
          maxWidth: '460px',
          maxHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
          padding: '16px',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem' }}>👑 Master</h3>
            <span className="badge badge-lime" style={{ fontSize: '0.75rem', height: '24px', minWidth: '24px' }}>
              {total} {total === 1 ? 'usuário' : 'usuários'}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              className="btn-lime"
              onClick={() => {
                setPasswordTarget(null);
                setDeleteTarget(null);
                setError('');
                setSuccessMsg('');
                setShowCreateForm((v) => !v);
              }}
              style={{ padding: '4px 8px', fontSize: '0.75rem' }}
              title="Criar novo usuário"
            >
              + Novo
            </button>
            <button
              type="button"
              className="btn-cyan"
              onClick={loadUsers}
              disabled={loading}
              style={{ padding: '4px 10px', fontSize: '0.85rem' }}
              title="Atualizar lista"
            >
              ↻
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={onClose}
              style={{ fontSize: '1.1rem', color: 'var(--black)', padding: '4px 8px' }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Search filter */}
        <input
          className="input-brutal"
          placeholder="Filtrar por email..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          style={{ padding: '10px 12px', fontSize: '0.9rem', marginBottom: '12px' }}
        />

        {/* Alerts */}
        {error && (
          <div style={{ background: '#FEE2E2', border: '2px solid var(--red)', color: '#991B1B', padding: '8px 10px', fontSize: '0.8rem', fontWeight: 600, marginBottom: '10px' }}>
            {error}
          </div>
        )}
        {successMsg && (
          <div style={{ background: '#DCFCE7', border: '2px solid var(--success-color)', color: '#166534', padding: '8px 10px', fontSize: '0.8rem', fontWeight: 600, marginBottom: '10px' }}>
            {successMsg}
          </div>
        )}

        {/* Create User Inline Box */}
        {showCreateForm && (
          <form
            onSubmit={handleCreateUser}
            style={{ background: '#ECFCCB', border: '2px solid var(--black)', padding: '12px', marginBottom: '12px' }}
          >
            <div style={{ fontSize: '0.78rem', fontWeight: 700, marginBottom: '6px' }}>
              ➕ Criar Novo Usuário
            </div>
            <input
              type="email"
              className="input-brutal"
              placeholder="Email do novo usuário"
              value={createEmail}
              onChange={(e) => setCreateEmail(e.target.value)}
              autoFocus
              style={{ padding: '8px 10px', fontSize: '0.9rem', marginBottom: '8px' }}
            />
            <input
              type="password"
              className="input-brutal"
              placeholder="Senha (mín. 6 caracteres)"
              value={createPassword}
              onChange={(e) => setCreatePassword(e.target.value)}
              style={{ padding: '8px 10px', fontSize: '0.9rem', marginBottom: '8px' }}
            />
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="btn-cyan"
                style={{ flex: 1, padding: '8px', fontSize: '0.8rem' }}
                onClick={() => { setShowCreateForm(false); setCreateEmail(''); setCreatePassword(''); }}
                disabled={creatingUser}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="btn-lime"
                style={{ flex: 1, padding: '8px', fontSize: '0.8rem' }}
                disabled={creatingUser}
              >
                {creatingUser ? 'Criando...' : 'Criar Usuário'}
              </button>
            </div>
          </form>
        )}

        {/* Password Change Inline Box */}
        {passwordTarget && (
          <form
            onSubmit={handleUpdatePassword}
            style={{ background: '#FFF9C4', border: '2px solid var(--black)', padding: '12px', marginBottom: '12px' }}
          >
            <div style={{ fontSize: '0.78rem', fontWeight: 700, marginBottom: '6px', wordBreak: 'break-all' }}>
              🔑 Nova senha para: {passwordTarget.email}
            </div>
            <input
              type="password"
              className="input-brutal"
              placeholder="Mínimo 6 caracteres"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoFocus
              style={{ padding: '8px 10px', fontSize: '0.9rem', marginBottom: '8px' }}
            />
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="btn-cyan"
                style={{ flex: 1, padding: '8px', fontSize: '0.8rem' }}
                onClick={() => { setPasswordTarget(null); setNewPassword(''); }}
                disabled={savingPassword}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="btn-lime"
                style={{ flex: 1, padding: '8px', fontSize: '0.8rem' }}
                disabled={savingPassword}
              >
                {savingPassword ? 'Salvando...' : 'Salvar Senha'}
              </button>
            </div>
          </form>
        )}

        {/* Delete Confirm Inline Box */}
        {deleteTarget && (
          <div style={{ background: '#FEE2E2', border: '2px solid var(--black)', padding: '12px', marginBottom: '12px' }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: '6px', wordBreak: 'break-all' }}>
              ⚠️ Excluir &quot;{deleteTarget.email}&quot;?
            </div>
            <div style={{ fontSize: '0.75rem', color: '#7F1D1D', marginBottom: '10px' }}>
              Todos os projetos, cômodos, locais, itens e fotos deste usuário serão apagados permanentemente.
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="btn-cyan"
                style={{ flex: 1, padding: '8px', fontSize: '0.8rem' }}
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn-red"
                style={{ flex: 1, padding: '8px', fontSize: '0.8rem' }}
                onClick={handleDeleteUser}
                disabled={deleting}
              >
                {deleting ? 'Excluindo...' : 'Confirmar Exclusão'}
              </button>
            </div>
          </div>
        )}

        {/* User List */}
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', paddingRight: '2px' }}>
          {loading && users.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '24px', fontSize: '0.9rem', color: 'var(--gray)', fontWeight: 600 }}>
              Carregando usuários...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '24px', fontSize: '0.9rem', color: 'var(--gray)', fontWeight: 600 }}>
              Nenhum usuário encontrado.
            </div>
          ) : (
            filteredUsers.map((u) => {
              const isSelf = u.email?.toLowerCase() === MASTER_EMAIL;
              return (
                <div
                  key={u.id}
                  style={{
                    border: '2px solid var(--black)',
                    padding: '10px',
                    background: isSelf ? '#F7FEE7' : 'var(--white)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.88rem', wordBreak: 'break-all', flex: 1 }}>
                      {u.email || '(sem email)'}
                    </span>
                    {isSelf && (
                      <span className="badge badge-yellow" style={{ fontSize: '0.65rem', height: '20px', padding: '0 6px' }}>
                        MASTER
                      </span>
                    )}
                  </div>

                  <div style={{ fontSize: '0.72rem', color: '#4B5563', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    <span>Criado: {formatDate(u.created_at)}</span>
                    <span>Último login: {formatDate(u.last_sign_in_at)}</span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px', marginTop: '2px' }}>
                    <button
                      type="button"
                      className="btn-yellow"
                      style={{ padding: '5px 10px', fontSize: '0.72rem', boxShadow: '2px 2px 0px var(--black)' }}
                      onClick={() => {
                        setDeleteTarget(null);
                        setError('');
                        setSuccessMsg('');
                        setPasswordTarget({ id: u.id, email: u.email });
                        setNewPassword('');
                      }}
                    >
                      🔑 Senha
                    </button>
                    {!isSelf && (
                      <button
                        type="button"
                        className="delete-btn"
                        style={{ padding: '5px 8px !important' }}
                        onClick={() => {
                          setPasswordTarget(null);
                          setError('');
                          setSuccessMsg('');
                          setDeleteTarget({ id: u.id, email: u.email });
                        }}
                        title="Excluir usuário"
                      >
                        <IconDelete />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
