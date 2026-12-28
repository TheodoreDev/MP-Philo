import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';

export function LoginPage() {
  const { authenticated, loading, login } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-page text-sm text-ink-light">
        Chargement…
      </div>
    );
  }

  if (authenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!password) return;
    setSubmitting(true);
    try {
      await login(password);
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setError(err.message);
      } else if (err instanceof ApiError && err.status === 401) {
        setError('Mot de passe incorrect.');
      } else {
        setError(err instanceof Error ? err.message : 'Erreur de connexion.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-page flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm rounded-[16px] border border-line bg-card p-7 shadow-hover">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-subtle border border-line text-ink">
            <Lock className="h-5 w-5" />
          </div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-ink-light mb-1">
            <span
              className="h-2 w-2 rounded-full"
              style={{ background: 'linear-gradient(135deg, #3b82f6, #db2777)' }}
            />
            CPGE MP · Français-Philosophie
          </div>
          <h1 className="font-serif text-xl font-semibold text-ink tracking-tight">
            Les arcanes de la création
          </h1>
          <p className="mt-1.5 text-xs text-ink-light">
            Accès privé — saisissez votre mot de passe pour ouvrir vos révisions.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="login-password" className="sr-only">
              Mot de passe
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                autoFocus
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mot de passe"
                className="w-full rounded-[10px] border border-line bg-subtle px-3.5 py-2.5 pr-10 text-sm text-ink placeholder:text-ink-light outline-none focus:border-ink focus:bg-card"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-ink-light hover:text-ink cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-[10px] bg-ink py-2.5 text-sm font-medium text-white hover:bg-ink/90 transition-colors cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'Vérification…' : 'Se connecter'}
          </button>
        </form>
      </div>
    </div>
  );
}
