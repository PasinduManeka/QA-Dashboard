import React from 'react';
import { createRoot } from 'react-dom/client';
import Dashboard from './Dashboard.jsx';
import Settings from './Settings.jsx';
import './styles.css';

function AuthGate() {
  const [auth, setAuth] = React.useState(null);
  const [error, setError] = React.useState('');
  const [username, setUsername] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [loginError, setLoginError] = React.useState('');
  React.useEffect(() => { fetch('/auth/me').then((response) => response.json()).then(setAuth).catch(() => setError('Could not check sign-in status.')); }, []);
  if (error) return <main className="auth-screen"><h1>Sign-in unavailable</h1><p>{error}</p></main>;
  if (!auth) return <main className="auth-screen"><span className="loader" />Checking access…</main>;
  if (!auth.authenticated) return <main className="auth-screen"><form className="auth-card" onSubmit={async (event) => { event.preventDefault(); setLoginError(''); try { const response = await fetch('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) }); const result = await response.json(); if (!response.ok) throw new Error(result.error); window.location.reload(); } catch (problem) { setLoginError(problem.message || 'Sign-in failed.'); } }}><span className="brand-icon">Q</span><h1>QA Work Dashboard</h1><p>Sign in with your QA account to view the work queue.</p><label className="settings-field">Username<input autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} /></label><label className="settings-field">Password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>{loginError && <p className="settings-message" role="alert">{loginError}</p>}<button className="refresh-button auth-button" type="submit">Sign in</button></form></main>;
  const App = window.location.pathname === '/settings' ? Settings : Dashboard;
  return <App auth={auth} onSignOut={async () => { await fetch('/auth/logout', { method: 'POST' }); window.location.assign('/'); }} />;
}

createRoot(document.getElementById('root')).render(<React.StrictMode><AuthGate /></React.StrictMode>);
