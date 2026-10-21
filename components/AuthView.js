'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useLanguage } from '@/contexts/LanguageContext';

export default function AuthView({ initialMode = 'login', onPasswordResetSuccess }) {
  const [mode, setMode] = useState(initialMode); // 'login' | 'register' | 'forgot' | 'reset'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState(null);
  const { t } = useLanguage();

  useEffect(() => {
    if (initialMode) {
      setMode(initialMode);
    }
  }, [initialMode]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Detectar parâmetros ou erros no hash da URL ao carregar
    const hash = window.location.hash || '';
    if (hash.includes('type=recovery')) {
      setMode('reset');
      setError(null);
    } else if (hash.includes('error_code=otp_expired') || hash.includes('otp_expired')) {
      setError(t('authErrors.link_expired') || 'O link de recuperação expirou ou é inválido. Por favor, solicite um novo abaixo.');
      setMode('forgot');
    }

    // Escutar evento de recuperação emitido pelo Supabase
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setMode('reset');
        setError(null);
      }
    });

    return () => subscription.unsubscribe();
  }, [t]);

  const translateError = (message) => {
    const dict = {
      "Invalid login credentials": t('authErrors.Invalid login credentials'),
      "User already registered": t('authErrors.User already registered'),
      "Password should be at least 6 characters": t('authErrors.Password should be at least 6 characters'),
      "Email link is invalid or has expired": t('authErrors.link_expired') || 'O link de recuperação expirou ou é inválido.',
      "otp_expired": t('authErrors.link_expired') || 'O link de recuperação expirou ou é inválido.',
    };
    for (const key of Object.keys(dict)) {
      if (message.includes(key)) return dict[key];
    }
    return t('authErrors.default');
  };

  const handleLoginOrRegister = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      if (mode === 'login') {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
      } else {
        const { error: signUpError } = await supabase.auth.signUp({ email, password });
        if (signUpError) throw signUpError;
        setSuccessMsg(t('auth.success_register'));
      }
    } catch (err) {
      setError(translateError(err.message || ''));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const redirectUrl = typeof window !== 'undefined'
        ? `${window.location.origin}/#type=recovery`
        : '';

      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: redirectUrl,
      });

      if (resetError) throw resetError;
      setSuccessMsg(t('auth.recovery_sent') || 'Link enviado! Verifique seu email para redefinir a senha.');
    } catch (err) {
      setError(translateError(err.message || ''));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (password.length < 6) {
      setError(t('authErrors.Password should be at least 6 characters'));
      return;
    }

    if (password !== confirmPassword) {
      setError(t('authErrors.passwords_dont_match') || 'As senhas não coincidem.');
      return;
    }

    setLoading(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;

      setSuccessMsg(t('auth.password_updated') || 'Senha alterada com sucesso! Entrando...');

      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', window.location.pathname);
      }

      setTimeout(() => {
        if (onPasswordResetSuccess) {
          onPasswordResetSuccess();
        } else {
          setMode('login');
          setPassword('');
          setConfirmPassword('');
        }
      }, 1500);
    } catch (err) {
      setError(translateError(err.message || ''));
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (newMode) => {
    setError(null);
    setSuccessMsg(null);
    setMode(newMode);
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', padding: '20px' }}>
      <div className="card" style={{ maxWidth: '420px', width: '100%', padding: '30px' }}>
        <h2 style={{ textAlign: 'center', marginBottom: '4px' }}>INDEXIA</h2>
        
        <p style={{ textAlign: 'center', color: 'var(--gray)', marginBottom: '24px', fontSize: '0.9rem' }}>
          {mode === 'login' && t('auth.login')}
          {mode === 'register' && t('auth.register')}
          {mode === 'forgot' && (t('auth.recovery_title') || 'Recuperar Senha')}
          {mode === 'reset' && (t('auth.reset_title') || 'Nova Senha')}
        </p>

        {/* ALERTA DE ERRO EM VERMELHO E BOLD */}
        {error && (
          <div style={{
            backgroundColor: '#FEE2E2',
            border: '2px solid var(--red, #EF4444)',
            color: 'var(--red, #EF4444)',
            fontWeight: '700',
            fontSize: '14px',
            padding: '12px 14px',
            borderRadius: '4px',
            marginBottom: '18px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '1.2rem', lineHeight: 1 }}>⚠️</span>
              <span style={{ flex: 1 }}>{error}</span>
            </div>
            
            {mode === 'login' && (
              <button
                type="button"
                onClick={() => switchMode('forgot')}
                style={{
                  background: 'none',
                  border: 'none',
                  boxShadow: 'none',
                  padding: 0,
                  color: 'var(--red, #EF4444)',
                  textDecoration: 'underline',
                  fontSize: '13px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  textAlign: 'left'
                }}
              >
                {t('auth.forgot_password_prompt') || 'Esqueceu a senha? Clique aqui para recuperar'}
              </button>
            )}
          </div>
        )}

        {/* ALERTA DE SUCESSO */}
        {successMsg && (
          <div style={{
            backgroundColor: '#DCFCE7',
            border: '2px solid var(--success-color, #16A34A)',
            color: 'var(--success-color, #16A34A)',
            fontWeight: '700',
            fontSize: '14px',
            padding: '12px 14px',
            borderRadius: '4px',
            marginBottom: '18px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <span>✅</span>
            <span>{successMsg}</span>
          </div>
        )}

        {/* 1. MODO LOGIN OU CADASTRO */}
        {(mode === 'login' || mode === 'register') && (
          <form onSubmit={handleLoginOrRegister} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: 600 }}>{t('auth.email')}</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="search-input"
                style={{ width: '100%' }}
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
                <label style={{ fontWeight: 600 }}>{t('auth.password')}</label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    style={{
                      background: 'none',
                      border: 'none',
                      boxShadow: 'none',
                      padding: 0,
                      color: 'var(--blue)',
                      fontSize: '12px',
                      fontWeight: '600',
                      textDecoration: 'underline',
                      cursor: 'pointer'
                    }}
                  >
                    {t('auth.forgot_password') || 'Esqueceu a senha?'}
                  </button>
                )}
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="search-input"
                style={{ width: '100%' }}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-blue"
              style={{ padding: '12px', marginTop: '10px', width: '100%' }}
            >
              {loading ? t('auth.wait') : (mode === 'login' ? t('auth.enter') : t('auth.register_btn'))}
            </button>
          </form>
        )}

        {/* 2. MODO RECUPERAR SENHA (ESQUECI A SENHA) */}
        {mode === 'forgot' && (
          <form onSubmit={handleForgotPassword} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            <p style={{ fontSize: '0.9rem', color: 'var(--black)', lineHeight: '1.4' }}>
              {t('auth.recovery_desc') || 'Digite seu email para receber o link de recuperação de senha.'}
            </p>

            <div>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: 600 }}>{t('auth.email')}</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="search-input"
                style={{ width: '100%' }}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-lime"
              style={{ padding: '12px', marginTop: '10px', width: '100%' }}
            >
              {loading ? t('auth.wait') : (t('auth.send_recovery_btn') || 'Enviar Link de Recuperação')}
            </button>

            <button
              type="button"
              onClick={() => switchMode('login')}
              className="btn-ghost"
              style={{ padding: '8px', width: '100%', textDecoration: 'underline', fontSize: '0.85rem' }}
            >
              {t('auth.back_to_login') || 'Voltar para o Login'}
            </button>
          </form>
        )}

        {/* 3. MODO REDEFINIR SENHA (DIGITAR NOVA SENHA) */}
        {mode === 'reset' && (
          <form onSubmit={handleResetPassword} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            <p style={{ fontSize: '0.9rem', color: 'var(--black)', lineHeight: '1.4' }}>
              {t('auth.reset_desc') || 'Digite sua nova senha abaixo:'}
            </p>

            <div>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: 600 }}>
                {t('auth.new_password') || 'Nova Senha'}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className="search-input"
                style={{ width: '100%' }}
                placeholder="Mínimo 6 caracteres"
              />
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: 600 }}>
                {t('auth.confirm_new_password') || 'Confirmar Nova Senha'}
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={6}
                className="search-input"
                style={{ width: '100%' }}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-lime"
              style={{ padding: '12px', marginTop: '10px', width: '100%' }}
            >
              {loading ? t('auth.wait') : (t('auth.save_new_password') || 'Salvar Nova Senha')}
            </button>

            <button
              type="button"
              onClick={() => switchMode('login')}
              className="btn-ghost"
              style={{ padding: '8px', width: '100%', textDecoration: 'underline', fontSize: '0.85rem' }}
            >
              {t('auth.back_to_login') || 'Voltar para o Login'}
            </button>
          </form>
        )}

        {/* RODAPÉ PARA TROCA ENTRE LOGIN E CADASTRO */}
        {(mode === 'login' || mode === 'register') && (
          <div style={{ textAlign: 'center', marginTop: '20px', fontSize: '14px' }}>
            <button
              type="button"
              onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
              style={{ background: 'none', border: 'none', boxShadow: 'none', padding: 0, color: 'var(--blue)', cursor: 'pointer', textDecoration: 'underline' }}
            >
              {mode === 'login' ? t('auth.no_account') : t('auth.has_account')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
