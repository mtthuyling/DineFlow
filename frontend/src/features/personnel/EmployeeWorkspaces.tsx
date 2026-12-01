import {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {RefreshCw, ShieldCheck} from 'lucide-react';
import {useAuth} from '../../context/AuthContext';
import {firebaseAuth} from '../../lib/firebase';
import {ApiClient, ApiError} from '../../lib/apiClient';

interface Employee {id: number; name: string; email: string; role: string; status: string; branch_workspaces?: string[]}
interface Profile extends Employee {enabled_workspaces: string[]}
const names: Record<string, string> = {staff: 'Phục vụ', kitchen: 'Bếp', manager: 'Quản lý'};
const inputStyle = {padding: 12, border: '1px solid #d1d5db', borderRadius: 10, maxWidth: '100%'};
function errorText(error: unknown) {
  if (error instanceof ApiError && error.code === 'email_unverified') return 'Cần xác minh email Firebase trước khi dùng API.';
  if (error instanceof ApiError && error.status === 409) return 'Quyền đã đổi ở nơi khác. Đóng hộp và mở lại trước khi lưu.';
  return error instanceof Error ? error.message : 'Không thể kết nối Laravel.';
}

export function EmployeeWorkspaces() {
  const {currentUser, currentRole} = useAuth();
  const [branches, setBranches] = useState<{id: string; name: string}[]>([]);
  const [branch, setBranch] = useState('');
  const [rows, setRows] = useState<Employee[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [search, setSearch] = useState('');
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [draft, setDraft] = useState<string[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const config = useMemo(() => {
    let active = false;
    const lifetime = {activate: () => {active = true;}, deactivate: () => {active = false;}};
    try {return {api: new ApiClient({base: import.meta.env.VITE_API_URL ?? '', production: import.meta.env.PROD, session: () => {
      const identity = firebaseAuth?.currentUser;
      return active && identity && identity.uid === currentUser?.id && currentRole === 'admin'
        ? {uid: identity.uid, workspace: 'admin' as const, token: refresh => identity.getIdToken(refresh)} : null;
    }}), lifetime, error: ''};} catch (e) {return {api: null, lifetime, error: errorText(e)};}
  }, [currentRole, currentUser?.id]);
  useLayoutEffect(() => {
    config.lifetime.activate();
    return () => config.lifetime.deactivate();
  }, [config]);
  const api = config.api;
  useEffect(() => {
    if (!api || currentRole !== 'admin') return;
    const cancel = new AbortController();
    (async () => {
      const all: {id: string; name: string}[] = [];
      for (let p = 1; ; p++) {
        const result = await api.request<{data: typeof all; meta: {last_page: number}}>('admin/branches', {query: {page: p}, signal: cancel.signal});
        all.push(...result.data); if (p >= result.meta.last_page) break;
      }
      if (!cancel.signal.aborted) {setBranches(all); setBranch(previous => all.some(b => b.id === previous) ? previous : all[0]?.id ?? '');}
    })().catch(e => {if (!cancel.signal.aborted) setError(errorText(e));});
    return () => cancel.abort();
  }, [api, currentRole, revision]);
  useEffect(() => {
    if (!api || !branch) return;
    const cancel = new AbortController();
    api.request<{data: Employee[]; meta: {last_page: number}}>(`admin/branches/${encodeURIComponent(branch)}/staff`, {query: {page}, signal: cancel.signal})
      .then(result => {if (!cancel.signal.aborted) {setError(''); setRows(result.data); setLastPage(result.meta.last_page);}})
      .catch(e => {if (!cancel.signal.aborted) {setRows([]); setError(errorText(e));}})
      .finally(() => {if (!cancel.signal.aborted) setLoading(false);});
    return () => cancel.abort();
  }, [api, branch, page, revision]);
  useEffect(() => {if (profile) dialog.current?.showModal();}, [profile]);
  async function permissions(person: Employee) {
    if (!api || busy) return; setBusy(true); setError(''); setNotice('');
    try {
      const result = await api.request<{data: Profile}>(`admin/branches/${encodeURIComponent(branch)}/staff/${person.id}/workspaces`);
      setDraft(result.data.enabled_workspaces); setProfile(result.data);
    } catch (e) {setError(errorText(e));} finally {setBusy(false);}
  }
  async function save() {
    if (!api || !profile || busy) return; setBusy(true); setError('');
    try {
      await api.request(`admin/branches/${encodeURIComponent(branch)}/staff/${profile.id}/workspaces`, {method: 'PUT', body: {roles: draft, expected_roles: profile.enabled_workspaces}});
      dialog.current?.close(); setProfile(null); setRevision(n => n + 1); setNotice('Đã lưu quyền hỗ trợ vào Laravel.');
    } catch (e) {setError(errorText(e));} finally {setBusy(false);}
  }
  if (currentRole !== 'admin') return <p role="alert">Chỉ workspace Admin được quản lý quyền nhân sự.</p>;
  if (!api) return <section className="card" style={{padding: 24}}><h2>Nhân sự</h2><p role="alert">{config.error}</p><p>Cần cấu hình URL Laravel thật. Danh sách mẫu trên trình duyệt không được dùng thay dữ liệu server.</p></section>;
  return <section style={{display: 'grid', gap: 16}}>
    <h2>Nhân sự và quyền hỗ trợ</h2>
    <p>Dữ liệu từ Laravel. Các ô hỗ trợ giữ nguyên vai trò chính và chỉ áp dụng tại chi nhánh đang chọn.</p>
    <div style={{display: 'flex', flexWrap: 'wrap', gap: 12}}>
      <label>Chi nhánh <select style={inputStyle} value={branch} disabled={busy || !!profile} onChange={e => {setBranch(e.target.value); setPage(1);}}>{branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
      <input style={inputStyle} aria-label="Tìm trong trang nhân viên hiện tại" placeholder="Tìm trong trang hiện tại" value={search} onChange={e => setSearch(e.target.value)}/>
      <button className="btn btn-secondary" disabled={busy || loading} onClick={() => setRevision(n => n + 1)}><RefreshCw size={18}/>Tải lại</button>
    </div>
    {error && !profile && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    {loading ? <p role="status">Đang tải nhân sự…</p> : !error && rows.length === 0 ? <p>Chưa có nhân sự ở chi nhánh này.</p> : rows.filter(p => `${p.name} ${p.email}`.toLocaleLowerCase().includes(search.toLocaleLowerCase())).map(person => <article className="card" style={{padding: 16, display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between'}} key={person.id}>
      <div><h3>{person.name}</h3><p>{person.email}</p><p>{(person.branch_workspaces ?? [person.role]).map(r => names[r] ?? r).join(' · ')} — {person.status === 'locked' ? 'Đã khóa' : 'Đang hoạt động'}</p></div>
      <button className="btn btn-primary" disabled={busy} onClick={() => permissions(person)}><ShieldCheck size={18}/>Phân quyền hỗ trợ</button>
    </article>)}
    {!!branch && <nav aria-label="Phân trang nhân viên" style={{display: 'flex', gap: 16}}><button className="btn btn-secondary" disabled={page <= 1 || loading} onClick={() => setPage(n => n - 1)}>Trước</button><span>Trang {page}/{lastPage}</span><button className="btn btn-secondary" disabled={page >= lastPage || loading} onClick={() => setPage(n => n + 1)}>Sau</button></nav>}
    {profile && <dialog ref={dialog} aria-labelledby="permissions-title" onCancel={e => {if (busy) e.preventDefault(); else setProfile(null);}} style={{margin: 'auto', padding: 24, borderRadius: 16, border: '1px solid #ddd', width: 'min(460px, calc(100vw - 32px))', maxHeight: '85dvh'}}>
      <h3 id="permissions-title">Quyền của {profile.name}</h3><p>{branches.find(b => b.id === branch)?.name}</p><p>Cuối ca, bỏ tích quyền hỗ trợ rồi lưu.</p>
      {['staff', 'kitchen'].map(role => <label key={role} style={{display: 'flex', alignItems: 'center', gap: 12, minHeight: 48}}><input type="checkbox" checked={draft.includes(role)} disabled={busy || (profile.role === role && profile.enabled_workspaces.includes(role))} onChange={e => setDraft(previous => e.target.checked ? [...previous, role] : previous.filter(r => r !== role))}/>{names[role]}{profile.role === role ? ' (vai trò chính)' : ''}</label>)}
      {error && <p role="alert">{error}</p>}<div style={{display: 'flex', gap: 12, marginTop: 20}}><button className="btn btn-secondary" disabled={busy} onClick={() => {dialog.current?.close(); setProfile(null);}}>Hủy</button><button className="btn btn-primary" disabled={busy || [...draft].sort().join() === [...profile.enabled_workspaces].sort().join()} onClick={save}>{busy ? 'Đang lưu…' : 'Lưu quyền hỗ trợ'}</button></div>
    </dialog>}
  </section>;
}
