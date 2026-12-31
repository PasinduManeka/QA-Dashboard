import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import session from 'express-session';

const dataDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../data');
const usersPath = path.join(dataDir, 'users.json');
const accessPath = path.join(dataDir, 'access.json');
export const authConfigured = true;
export const sessionMiddleware = session({ name: 'qa.sid', secret: process.env.SESSION_SECRET || 'qa-dashboard-local-only-session-secret', resave: false, saveUninitialized: false, cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 8 * 60 * 60 * 1000 } });

function readUsers() {
  try {
    const users = JSON.parse(fs.readFileSync(usersPath, 'utf8'));
    if (!Array.isArray(users)) throw new Error('User store must be a JSON array.');
    return users.map((user) => {
      const parts = String(user.firstName || user.displayName || user.username || '').trim().split(/\s+/);
      return { ...user, isActive: user.isActive !== false && !user.deletedAt, firstName: user.firstName || parts[0] || '', lastName: user.lastName || parts.slice(1).join(' '), email: user.email || `${user.username}@local.test` };
    });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

function safeEqual(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function roleFor(user) {
  if (!user?.role) return null;
  try {
    const current = readUsers().find((entry) => entry.username.toLowerCase() === String(user.username || '').toLowerCase());
    return current && current.isActive && readAccess().roles.some((role) => role.id === current.role) ? current.role : null;
  } catch { return null; }
}

function readAccess() {
  try { return JSON.parse(fs.readFileSync(accessPath, 'utf8')); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return { roles: [{ id: 'qa-member', name: 'QA member', permissions: ['work-items.view'] }, { id: 'qa-lead', name: 'QA lead', permissions: ['work-items.view', 'settings.manage', 'users.manage', 'roles.manage', 'permissions.manage'] }], permissions: [{ id: 'work-items.view', name: 'View work items' }, { id: 'settings.manage', name: 'Manage master settings' }, { id: 'users.manage', name: 'Manage users' }, { id: 'roles.manage', name: 'Manage roles' }, { id: 'permissions.manage', name: 'Manage permissions' }] };
  }
}

export function getAdminData() { return { users: readUsers().map(({ password, ...user }) => user), ...readAccess() }; }
export function saveAdminData({ users, roles, permissions }) {
  if (!Array.isArray(users) || !Array.isArray(roles) || !Array.isArray(permissions)) throw new Error('Users, roles, and permissions must be lists.');
  if (!roles.some((role) => role.id === 'qa-lead')) throw new Error('The qa-lead role cannot be removed.');
  if (new Set(roles.map((role) => role.id)).size !== roles.length || new Set(permissions.map((item) => item.id)).size !== permissions.length) throw new Error('Role and permission IDs must be unique.');
  if (new Set(users.map((user) => user.username?.trim().toLowerCase())).size !== users.length) throw new Error('Usernames must be unique.');
  for (const user of users) if (!user.username?.trim() || !roles.some((role) => role.id === user.role) || !user.firstName?.trim() || !user.lastName?.trim() || !user.email?.trim() || (user.isNew && !user.password)) throw new Error('Each user needs first name, last name, username, email, and a valid role; new users need a password.');
  if (!users.some((user) => user.role === 'qa-lead' && user.isActive !== false && !user.deletedAt)) throw new Error('At least one active user must keep the qa-lead role.');
  for (const role of roles) if (!Array.isArray(role.permissions) || role.permissions.some((id) => !permissions.some((permission) => permission.id === id))) throw new Error(`Role ${role.id || '(blank)'} references an invalid permission.`);
  fs.mkdirSync(dataDir, { recursive: true });
  const prior = readUsers();
  const mergedUsers = users.map((user) => {
    const old = prior.find((entry) => entry.username.toLowerCase() === String(user.originalUsername || user.username).toLowerCase());
    return { username: user.username.trim(), firstName: user.firstName.trim(), lastName: user.lastName.trim(), email: user.email.trim(), displayName: `${user.firstName.trim()} ${user.lastName.trim()}`, role: user.role, isActive: user.isActive !== false && !user.deletedAt, deletedAt: user.deletedAt || null, password: user.password || old?.password || '' };
  });
  fs.writeFileSync(usersPath, `${JSON.stringify(mergedUsers, null, 2)}\n`, { mode: 0o600 });
  fs.writeFileSync(accessPath, `${JSON.stringify({ roles, permissions }, null, 2)}\n`, { mode: 0o600 });
}

export function requirePermission(permission) {
  return (request, response, next) => {
    const roleId = roleFor(request.session?.user);
    if (!roleId) return response.status(401).json({ error: 'Sign in with an authorized QA account to continue.' });
    if (!readAccess().roles.find((role) => role.id === roleId)?.permissions.includes(permission)) return response.status(403).json({ error: 'Your role does not allow this action.' });
    next();
  };
}

export function requireRole(...roles) {
  return (request, response, next) => {
    const role = roleFor(request.session?.user);
    if (!role) return response.status(401).json({ error: 'Sign in with an authorized QA account to continue.' });
    if (!roles.includes(role)) return response.status(403).json({ error: 'Your QA role does not allow this action.' });
    next();
  };
}

export function installAuthRoutes(app) {
  app.get('/auth/config', (_request, response) => response.json({ configured: true, mode: 'local-json' }));
  app.get('/auth/me', (request, response) => {
    const user = request.session?.user;
    const role = readAccess().roles.find((item) => item.id === roleFor(user));
    response.json({ authenticated: Boolean(role), role: role?.id || null, roleName: role?.name || '', permissions: role?.permissions || [], displayName: user?.displayName || '', username: user?.username || '' });
  });
  app.post('/auth/login', (request, response) => {
    let user;
    try { user = readUsers().find((entry) => entry.isActive && entry.username?.toLowerCase() === String(request.body?.username || '').trim().toLowerCase()); }
    catch { return response.status(500).json({ error: 'Could not read local user store.' }); }
    if (!user || !safeEqual(user.password, request.body?.password || '') || !roleFor(user)) return response.status(401).json({ error: 'Username or password is incorrect.' });
    request.session.regenerate((error) => {
      if (error) return response.status(500).json({ error: 'Could not create a session.' });
      request.session.user = { username: user.username, displayName: user.displayName || user.username, role: user.role };
      response.json({ ok: true });
    });
  });
  app.post('/auth/logout', (request, response) => request.session.destroy(() => response.clearCookie('qa.sid', { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' }).json({ ok: true })));
}
