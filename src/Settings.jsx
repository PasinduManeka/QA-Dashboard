import { useEffect, useState } from 'react';

const defaults = { servers: [], workItemTypes: [], qaTags: [], requiredState: 'Committed', requiredTestingStatus: 'Ready' };
const listFields = [['servers', 'Servers'], ['workItemTypes', 'Tracked work item types'], ['qaTags', 'QA member tags']];

function ChipInput({ label, values, onChange }) {
  const [draft, setDraft] = useState('');
  function addDraft() {
    const entries = draft.split(',').map((value) => value.trim()).filter(Boolean);
    if (!entries.length) return;
    onChange([...values, ...entries]);
    setDraft('');
  }
  function handleKeyDown(event) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      addDraft();
    } else if (event.key === 'Backspace' && !draft && values.length) {
      onChange(values.slice(0, -1));
    }
  }
  return <label className="settings-field">{label}<div className="chip-input" onClick={() => document.getElementById(`chip-${label}`)?.focus()}><div className="chip-list">{values.map((value, index) => <span className="input-chip" key={`${value}-${index}`}>{value}<button type="button" aria-label={`Remove ${value}`} onClick={() => onChange(values.filter((_, itemIndex) => itemIndex !== index))}>×</button></span>)}<input id={`chip-${label}`} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={handleKeyDown} onBlur={addDraft} placeholder={values.length ? 'Add another…' : 'Type a value and press Enter'} /></div></div><small>Press Enter or comma to add each value. Values must be unique and nonblank.</small></label>;
}

function SelectMenu({ label, value, options, onChange }) {
  const [open, setOpen] = useState(false);
  return <div className="settings-field custom-select-field">{label}<div className="custom-select-wrap"><button type="button" className={`custom-select-trigger ${open ? 'open' : ''}`} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)} onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false); if (event.key === 'ArrowDown') { event.preventDefault(); setOpen(true); } }}>{options.find((option) => option.value === value)?.label || 'Select…'}<span aria-hidden="true">⌄</span></button>{open && <div className="custom-select-menu" role="listbox" aria-label={label}>{options.map((option) => <button type="button" role="option" aria-selected={option.value === value} className={option.value === value ? 'selected' : ''} key={option.value} onClick={() => { onChange(option.value); setOpen(false); }}>{option.label}{option.value === value && <span aria-hidden="true">✓</span>}</button>)}</div>}</div></div>;
}

function Pagination({ page, total, onChange }) {
  const pageCount = Math.ceil(total / 5);
  if (pageCount <= 1) return null;

  const visiblePages = new Set([1, pageCount, page - 1, page, page + 1]);
  const pageItems = [];
  let previousPage = 0;
  [...visiblePages].filter((number) => number >= 1 && number <= pageCount).sort((a, b) => a - b).forEach((number) => {
    if (number - previousPage > 1) pageItems.push('ellipsis-' + number);
    pageItems.push(number);
    previousPage = number;
  });

  return <nav className="table-pagination" aria-label="Table pages">
    <button type="button" className="pagination-arrow" aria-label="Previous page" onClick={() => onChange(page - 1)} disabled={page === 1}>‹</button>
    {pageItems.map((item) => typeof item === 'number'
      ? <button type="button" key={item} className={item === page ? 'active' : ''} aria-current={item === page ? 'page' : undefined} aria-label={`Page ${item}`} onClick={() => onChange(item)}>{item}</button>
      : <span className="pagination-ellipsis" key={item} aria-hidden="true">…</span>)}
    <button type="button" className="pagination-arrow" aria-label="Next page" onClick={() => onChange(page + 1)} disabled={page === pageCount}>›</button>
  </nav>;
}
export default function Settings({ auth, onSignOut }) {
  const [page, setPage] = useState('User');
  const [settings, setSettings] = useState(defaults);
  const [admin, setAdmin] = useState({ users: [], roles: [], permissions: [] });
  const [configured, setConfigured] = useState(false);
  const [message, setMessage] = useState('Loading settings…');
  const [saving, setSaving] = useState(false);
  const [userModal, setUserModal] = useState(null);
  const [viewUser, setViewUser] = useState(null);
  const [deleteUser, setDeleteUser] = useState(null);
  const [roleModal, setRoleModal] = useState(null);
  const [viewRole, setViewRole] = useState(null);
  const [permissionModal, setPermissionModal] = useState(null);
  const [viewPermission, setViewPermission] = useState(null);
  const [tablePages, setTablePages] = useState({ User: 1, Roles: 1, Permissions: 1 });
  const pageRows = (rows, key) => rows.slice((tablePages[key] - 1) * 5, tablePages[key] * 5);
  const setTablePage = (key, value) => setTablePages((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    fetch('/api/settings').then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load settings.');
      setSettings({ ...defaults, ...result });
      setConfigured(result.configured);
      setMessage(result.configured ? '' : 'Microsoft Entra sign-in is not configured on the backend.');
    }).catch((error) => setMessage(error.message));
    fetch('/api/admin').then((response) => response.json()).then((result) => { if (result.users) setAdmin(result); }).catch(() => {});
  }, []);

  function changeList(key, values) {
    setSettings((current) => ({ ...current, [key]: values }));
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const response = await fetch('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(settings) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not save settings.');
      setMessage('Settings saved. The dashboard will use them on its next refresh.');
    } catch (error) { setMessage(error.message); }
    finally { setSaving(false); }
  }

  async function saveAdmin(event) {
    event.preventDefault(); setSaving(true); setMessage('');
    try {
      const response = await fetch('/api/admin', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(admin) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || 'Could not save changes.');
      setAdmin((current) => ({ ...current, users: current.users.map(({ password, isNew, ...user }) => user) }));
      setMessage(`${page} saved successfully.`);
    } catch (error) { setMessage(error.message); } finally { setSaving(false); }
  }

  const nav = ['User', 'Roles', 'Permissions', 'Master Settings'];
  const setAdminRows = (key, rows) => setAdmin((current) => ({ ...current, [key]: rows }));

  async function saveUser(event) {
    event.preventDefault();
    const record = { ...userModal, displayName: `${userModal.firstName} ${userModal.lastName}`.trim() };
    const users = userModal.isNew ? [...admin.users, record] : admin.users.map((user) => user.username === userModal.originalUsername ? record : user);
    setAdmin((current) => ({ ...current, users }));
    const updated = { ...admin, users };
    setSaving(true); setMessage('');
    try {
      const response = await fetch('/api/admin', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(updated) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || 'Could not save user.');
      setAdmin((current) => ({ ...current, users: current.users.map(({ password, isNew, originalUsername, ...user }) => user) }));
      setUserModal(null); setMessage('User saved successfully.');
    } catch (error) { setMessage(error.message); setAdmin((current) => ({ ...current, users: admin.users })); }
    finally { setSaving(false); }
  }

  async function confirmSoftDelete() {
    if (!deleteUser) return;
    const users = admin.users.map((user) => user.username === deleteUser.username ? { ...user, deletedAt: new Date().toISOString() } : user);
    setSaving(true);
    try {
      const response = await fetch('/api/admin', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...admin, users }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || 'Could not delete user.');
      setAdmin((current) => ({ ...current, users: current.users.map((user) => user.username === deleteUser.username ? { ...user, deletedAt: new Date().toISOString() } : user) }));
      setDeleteUser(null); setMessage('User deleted.');
    } catch (error) { setMessage(error.message); }
    finally { setSaving(false); }
  }

  async function saveRecord(kind, modal, close) {
    const key = kind === 'role' ? 'roles' : 'permissions';
    const rows = modal.isNew
      ? [...admin[key], { ...modal, isNew: undefined }]
      : admin[key].map((item) => item.id === modal.originalId ? { ...modal, isNew: undefined, originalId: undefined } : item);
    const next = { ...admin, [key]: rows };
    setSaving(true); setMessage('');
    try {
      const response = await fetch('/api/admin', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(next) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || `Could not save ${kind}.`);
      setAdmin(next); close(null); setMessage(`${kind === 'role' ? 'Role' : 'Permission'} saved successfully.`);
    } catch (error) { setMessage(error.message); } finally { setSaving(false); }
  }

  async function deleteRecord(kind, record) {
    const key = kind === 'role' ? 'roles' : 'permissions';
    const next = { ...admin, [key]: admin[key].filter((item) => item.id !== record.id) };
    if (kind === 'permission') next.roles = admin.roles.map((role) => ({ ...role, permissions: (role.permissions || []).filter((id) => id !== record.id) }));
    setSaving(true); setMessage('');
    try {
      const response = await fetch('/api/admin', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(next) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || `Could not delete ${kind}.`);
      setAdmin(next); setMessage(`${kind === 'role' ? 'Role' : 'Permission'} deleted.`);
    } catch (error) { setMessage(error.message); } finally { setSaving(false); }
  }

  return <main className="page-shell">
    <header className="topbar"><a className="brand" href="/"><span className="brand-icon">Q</span><span>QA <b>Dashboard</b></span></a><div className="topbar-right"><a className="settings-link" href="/">Back to queue</a><span className="signed-in-user"><span>{auth?.displayName || auth?.username}</span><b>QA lead</b></span><button className="sign-out-button" type="button" onClick={onSignOut}>Sign out</button></div></header>
    <div className="content settings-content"><div className="eyebrow"><span /> ADMINISTRATION</div><h1>Settings</h1><p className="intro-copy">Manage users, access rules, and dashboard configuration.</p>
      <nav className="settings-tabs" aria-label="Settings sections">{nav.map((tab) => <button type="button" className={page === tab ? 'active' : ''} key={tab} onClick={() => { setPage(tab); setMessage(''); }}>{tab}</button>)}</nav>
      {page === 'Master Settings' && <form className="settings-form" onSubmit={save}>{listFields.map(([key, label]) => <ChipInput key={key} label={label} values={settings[key]} onChange={(values) => changeList(key, values)} />)}<div className="settings-inline"><label className="settings-field">Required work item state<input value={settings.requiredState} onChange={(event) => setSettings({ ...settings, requiredState: event.target.value })} /></label><label className="settings-field">Required Testing status<input value={settings.requiredTestingStatus} onChange={(event) => setSettings({ ...settings, requiredTestingStatus: event.target.value })} /></label></div>{message && <p className="settings-message" role="status">{message}</p>}<div className="settings-actions"><button className="refresh-button" type="submit" disabled={!configured || saving}>{saving ? 'Saving…' : 'Save master settings'}</button></div></form>}
        {userModal && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setUserModal(null); }}><form className="user-modal" role="dialog" aria-modal="true" aria-labelledby="user-modal-title" onSubmit={saveUser}><div className="modal-heading"><div><h2 id="user-modal-title">{userModal.isNew ? 'Add user' : 'Edit user'}</h2><p>Enter the user account details.</p></div><button type="button" className="modal-close" aria-label="Close" onClick={() => setUserModal(null)}>×</button></div><div className="user-modal-grid">{[['firstName','First Name'],['lastName','Last Name'],['username','Username'],['email','Email']].map(([key,label]) => <label className="settings-field" key={key}>{label}<input required type={key === 'email' ? 'email' : 'text'} value={userModal[key] || ''} onChange={(event) => setUserModal({ ...userModal, [key]: event.target.value })} /></label>)}<label className="settings-field">Password<input type="password" autoComplete="new-password" required={userModal.isNew} placeholder={userModal.isNew ? 'Enter a password' : 'Leave blank to keep current'} value={userModal.password || ''} onChange={(event) => setUserModal({ ...userModal, password: event.target.value })} /></label><SelectMenu label="Role" value={userModal.role} options={admin.roles.map((role) => ({ value: role.id, label: role.name }))} onChange={(role) => setUserModal({ ...userModal, role })} /><SelectMenu label="Account status" value={userModal.isActive === false ? 'inactive' : 'active'} options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} onChange={(value) => setUserModal({ ...userModal, isActive: value === 'active' })} /></div>{message && <p className="settings-message" role="alert">{message}</p>}<div className="modal-actions"><button type="button" className="view-link" onClick={() => setUserModal(null)}>Cancel</button><button className="refresh-button" type="submit" disabled={saving}>{saving ? 'Saving…' : userModal.isNew ? 'Create user' : 'Save changes'}</button></div></form></div>}
        {viewUser && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setViewUser(null); }}><section className="user-modal" role="dialog" aria-modal="true" aria-labelledby="view-user-title"><div className="modal-heading"><div><h2 id="view-user-title">User details</h2><p>Account information</p></div><button type="button" className="modal-close" aria-label="Close" onClick={() => setViewUser(null)}>×</button></div><dl className="user-details"><dt>First Name</dt><dd>{viewUser.firstName}</dd><dt>Last Name</dt><dd>{viewUser.lastName}</dd><dt>Username</dt><dd>{viewUser.username}</dd><dt>Email</dt><dd>{viewUser.email}</dd><dt>Account status</dt><dd><span className={`activity-status ${viewUser.isActive ? 'active' : 'inactive'}`}>{viewUser.isActive ? 'Active' : 'Inactive'}</span></dd><dt>Role</dt><dd>{admin.roles.find((role) => role.id === viewUser.role)?.name || viewUser.role}</dd></dl><div className="modal-actions"><button type="button" className="refresh-button" onClick={() => setViewUser(null)}>Close</button></div></section></div>}
        {deleteUser && <div className="modal-backdrop" role="presentation"><section className="user-modal confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-user-title"><div className="modal-heading"><div><h2 id="delete-user-title">Delete user?</h2><p>This will deactivate {deleteUser.username}. They will no longer be able to sign in.</p></div></div><div className="modal-actions"><button type="button" className="view-link" onClick={() => setDeleteUser(null)}>Cancel</button><button type="button" className="delete-confirm-button" onClick={confirmSoftDelete} disabled={saving}>Yes, Delete it</button></div></section></div>}
        {page === 'User' && <section className="settings-form user-section"><div className="admin-list-heading"><div><h2>Users</h2><p>Manage dashboard users.</p></div><button type="button" className="refresh-button" onClick={() => setUserModal({ firstName: '', lastName: '', username: '', email: '', password: '', role: admin.roles[0]?.id || '', isActive: true, isNew: true })}>+ Add user</button></div><div className="user-table-wrap"><table className="users-table admin-table"><thead><tr><th>First name</th><th>Last name</th><th>Username</th><th>Email</th><th>Activity</th><th>Actions</th></tr></thead><tbody>{pageRows(admin.users, 'User').map((user) => <tr key={user.username}><td>{user.firstName}</td><td>{user.lastName}</td><td>{user.username}</td><td>{user.email}</td><td><span className={`activity-status ${user.isActive === false ? 'inactive' : 'active'}`}>{user.isActive === false ? 'Inactive' : 'Active'}</span></td><td><div className="user-actions"><button className="view-user-action" type="button" aria-label={`View ${user.username}`} onClick={() => setViewUser(user)}>View</button><button className="edit-action" type="button" aria-label={`Edit ${user.username}`} onClick={() => setUserModal({ ...user, password: '', isNew: false, originalUsername: user.username })}>✎</button><button className="delete-action" type="button" aria-label={`Delete ${user.username}`} onClick={() => setDeleteUser(user)}>▤</button></div></td></tr>)}</tbody></table><Pagination page={tablePages.User} total={admin.users.length} onChange={(value) => setTablePage('User', value)} />{admin.users.length === 0 && <p className="empty-users">No users yet. Add a user to get started.</p>}</div>{message && <p className="settings-message" role="status">{message}</p>}</section>}
      {page === 'Roles' && <section className="settings-form user-section"><div className="admin-list-heading"><div><h2>Roles</h2><p>Manage roles and their permissions.</p></div><button type="button" className="refresh-button" onClick={() => setRoleModal({ id: '', name: '', description: '', isActive: true, permissions: [], isNew: true })}>+ Add role</button></div><div className="user-table-wrap"><table className="users-table admin-table"><thead><tr><th>Role ID</th><th>Role name</th><th>Description</th><th>Activity</th><th>Actions</th></tr></thead><tbody>{pageRows(admin.roles, 'Roles').map((role) => <tr key={role.id}><td>{role.id}</td><td>{role.name}</td><td>{role.description || ''}</td><td><span className={`activity-status ${role.isActive === false ? 'inactive' : 'active'}`}>{role.isActive === false ? 'Inactive' : 'Active'}</span></td><td><div className="user-actions"><button className="view-user-action" type="button" title="View role" aria-label={`View ${role.name}`} onClick={() => setViewRole(role)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5c-5.1 0-9.3 4.1-11 7 1.7 2.9 5.9 7 11 7s9.3-4.1 11-7c-1.7-2.9-5.9-7-11-7Zm0 11.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9Zm0-2a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" /></svg></button><button className="edit-action" type="button" title="Edit role" aria-label={`Edit ${role.name}`} onClick={() => setRoleModal({ ...role, permissions: role.permissions || [], isNew: false, originalId: role.id })}>✎</button><button className="delete-action" type="button" title="Delete role" aria-label={`Delete ${role.name}`} disabled={role.id === 'qa-lead'} onClick={() => deleteRecord('role', role)}>▤</button></div></td></tr>)}</tbody></table><Pagination page={tablePages.Roles} total={admin.roles.length} onChange={(value) => setTablePage('Roles', value)} />{admin.roles.length === 0 && <p className="empty-users">No roles yet. Add a role to get started.</p>}</div>{message && <p className="settings-message" role="status">{message}</p>}</section>}
      {page === 'Permissions' && <section className="settings-form user-section"><div className="admin-list-heading"><div><h2>Permissions</h2><p>Manage dashboard permissions.</p></div><button type="button" className="refresh-button" onClick={() => setPermissionModal({ id: '', name: '', description: '', isActive: true, isNew: true })}>+ Add permission</button></div><div className="user-table-wrap"><table className="users-table admin-table"><thead><tr><th>Permission ID</th><th>Permission name</th><th>Description</th><th>Activity</th><th>Actions</th></tr></thead><tbody>{pageRows(admin.permissions, 'Permissions').map((permission) => <tr key={permission.id}><td>{permission.id}</td><td>{permission.name}</td><td>{permission.description || ''}</td><td><span className={`activity-status ${permission.isActive === false ? 'inactive' : 'active'}`}>{permission.isActive === false ? 'Inactive' : 'Active'}</span></td><td><div className="user-actions"><button className="view-user-action" type="button" title="View permission" aria-label={`View ${permission.name}`} onClick={() => setViewPermission(permission)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5c-5.1 0-9.3 4.1-11 7 1.7 2.9 5.9 7 11 7s9.3-4.1 11-7c-1.7-2.9-5.9-7-11-7Zm0 11.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9Zm0-2a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" /></svg></button><button className="edit-action" type="button" title="Edit permission" aria-label={`Edit ${permission.name}`} onClick={() => setPermissionModal({ ...permission, isNew: false, originalId: permission.id })}>✎</button><button className="delete-action" type="button" title="Delete permission" aria-label={`Delete ${permission.name}`} onClick={() => deleteRecord('permission', permission)}>▤</button></div></td></tr>)}</tbody></table><Pagination page={tablePages.Permissions} total={admin.permissions.length} onChange={(value) => setTablePage('Permissions', value)} />{admin.permissions.length === 0 && <p className="empty-users">No permissions yet. Add a permission to get started.</p>}</div>{message && <p className="settings-message" role="status">{message}</p>}</section>}
      {roleModal && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setRoleModal(null); }}><form className="user-modal" role="dialog" aria-modal="true" aria-labelledby="role-modal-title" onSubmit={(event) => { event.preventDefault(); saveRecord('role', roleModal, setRoleModal); }}><div className="modal-heading"><div><h2 id="role-modal-title">{roleModal.isNew ? 'Add role' : 'Edit role'}</h2><p>Enter role details and choose permissions.</p></div><button type="button" className="modal-close" aria-label="Close" onClick={() => setRoleModal(null)}>×</button></div><div className="user-modal-grid"><label className="settings-field">Role ID<input required value={roleModal.id} onChange={(event) => setRoleModal({ ...roleModal, id: event.target.value })} /></label><label className="settings-field">Role name<input required value={roleModal.name} onChange={(event) => setRoleModal({ ...roleModal, name: event.target.value })} /></label><label className="settings-field modal-span">Description<textarea rows="3" value={roleModal.description || ''} onChange={(event) => setRoleModal({ ...roleModal, description: event.target.value })} /></label><SelectMenu label="Activity" value={roleModal.isActive === false ? 'inactive' : 'active'} options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} onChange={(value) => setRoleModal({ ...roleModal, isActive: value === 'active' })} /><fieldset className="permission-checks modal-span"><legend>Permissions</legend>{admin.permissions.map((permission) => <label key={permission.id}><input type="checkbox" checked={(roleModal.permissions || []).includes(permission.id)} onChange={(event) => setRoleModal({ ...roleModal, permissions: event.target.checked ? [...(roleModal.permissions || []), permission.id] : roleModal.permissions.filter((id) => id !== permission.id) })} />{permission.name}</label>)}</fieldset></div>{message && <p className="settings-message" role="alert">{message}</p>}<div className="modal-actions"><button type="button" className="view-link" onClick={() => setRoleModal(null)}>Cancel</button><button className="refresh-button" type="submit" disabled={saving}>{saving ? 'Saving…' : roleModal.isNew ? 'Create role' : 'Save changes'}</button></div></form></div>}
      {permissionModal && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPermissionModal(null); }}><form className="user-modal" role="dialog" aria-modal="true" aria-labelledby="permission-modal-title" onSubmit={(event) => { event.preventDefault(); saveRecord('permission', permissionModal, setPermissionModal); }}><div className="modal-heading"><div><h2 id="permission-modal-title">{permissionModal.isNew ? 'Add permission' : 'Edit permission'}</h2><p>Enter permission details.</p></div><button type="button" className="modal-close" aria-label="Close" onClick={() => setPermissionModal(null)}>×</button></div><div className="user-modal-grid"><label className="settings-field">Permission ID<input required value={permissionModal.id} onChange={(event) => setPermissionModal({ ...permissionModal, id: event.target.value })} /></label><label className="settings-field">Permission name<input required value={permissionModal.name} onChange={(event) => setPermissionModal({ ...permissionModal, name: event.target.value })} /></label><label className="settings-field modal-span">Description<textarea rows="3" value={permissionModal.description || ''} onChange={(event) => setPermissionModal({ ...permissionModal, description: event.target.value })} /></label><SelectMenu label="Activity" value={permissionModal.isActive === false ? 'inactive' : 'active'} options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} onChange={(value) => setPermissionModal({ ...permissionModal, isActive: value === 'active' })} /></div>{message && <p className="settings-message" role="alert">{message}</p>}<div className="modal-actions"><button type="button" className="view-link" onClick={() => setPermissionModal(null)}>Cancel</button><button className="refresh-button" type="submit" disabled={saving}>{saving ? 'Saving…' : permissionModal.isNew ? 'Create permission' : 'Save changes'}</button></div></form></div>}
      {viewRole && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setViewRole(null); }}><section className="user-modal" role="dialog" aria-modal="true" aria-labelledby="view-role-title"><div className="modal-heading"><div><h2 id="view-role-title">Role details</h2><p>Role information</p></div><button type="button" className="modal-close" aria-label="Close" onClick={() => setViewRole(null)}>×</button></div><dl className="user-details"><dt>Role ID</dt><dd>{viewRole.id}</dd><dt>Role name</dt><dd>{viewRole.name}</dd><dt>Description</dt><dd>{viewRole.description || '—'}</dd><dt>Activity</dt><dd>{viewRole.isActive === false ? 'Inactive' : 'Active'}</dd><dt>Permissions</dt><dd>{admin.permissions.filter((permission) => (viewRole.permissions || []).includes(permission.id)).map((permission) => permission.name).join(', ') || 'None'}</dd></dl><div className="modal-actions"><button type="button" className="refresh-button" onClick={() => setViewRole(null)}>Close</button></div></section></div>}
      {viewPermission && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setViewPermission(null); }}><section className="user-modal" role="dialog" aria-modal="true" aria-labelledby="view-permission-title"><div className="modal-heading"><div><h2 id="view-permission-title">Permission details</h2><p>Permission information</p></div><button type="button" className="modal-close" aria-label="Close" onClick={() => setViewPermission(null)}>×</button></div><dl className="user-details"><dt>Permission ID</dt><dd>{viewPermission.id}</dd><dt>Permission name</dt><dd>{viewPermission.name}</dd><dt>Description</dt><dd>{viewPermission.description || '—'}</dd><dt>Activity</dt><dd>{viewPermission.isActive === false ? 'Inactive' : 'Active'}</dd></dl><div className="modal-actions"><button type="button" className="refresh-button" onClick={() => setViewPermission(null)}>Close</button></div></section></div>}
    </div>
  </main>;
}
