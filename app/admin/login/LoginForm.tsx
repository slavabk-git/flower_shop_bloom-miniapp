'use client';

import { useState, type FormEvent } from 'react';

export function LoginForm({ nextPath = '/admin/dashboard' }: { nextPath?: string }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError('');

    const response = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password })
    });

    if (response.ok) {
      window.location.href = nextPath;
      return;
    }

    const data = await response.json().catch(() => ({ error: 'Не удалось войти' }));
    setError(data.error || 'Не удалось войти');
    setLoading(false);
  }

  return (
    <form className="admin-login-card" onSubmit={submit}>
      <div>
        <span>Bloom CRM</span>
        <h1>Вход в админку</h1>
        <p>Закрытая панель для просмотра заказов и управления статусами.</p>
      </div>
      <label>
        <span>Пароль администратора</span>
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Введите пароль"
          autoFocus
          required
        />
      </label>
      {error && <p className="admin-error">{error}</p>}
      <button className="admin-primary" type="submit" disabled={loading}>
        {loading ? 'Проверяем...' : 'Войти'}
      </button>
    </form>
  );
}
