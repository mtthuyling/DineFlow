import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '../../context/AuthContext';
import { parseTableLocator, type TableLocator } from '../../lib/tableLocator';
import { apiError, type Row } from '../shared/apiHooks';

interface TableContext {
  locator: TableLocator | null;
  select: (locator: TableLocator | null) => void;
  participant: Row | null;
  join: (value?: TableLocator) => Promise<void>;
  error: string;
  busy: boolean;
  draft: Row[];
  setDraft: (rows: Row[]) => void;
  clear: () => void;
  attempt: Row | null;
  setAttempt: (value: Row | null) => void;
}
const Context = createContext<TableContext | null>(null);
export function TableSessionProvider({ children }: { children: ReactNode }) {
  const { api, currentUser, setActiveBranchId } = useAuth();
  const [locator, setLocator] = useState<TableLocator | null>(() =>
    parseTableLocator(window.location.href),
  );
  const [participant, setParticipant] = useState<Row | null>(null);
  const [draft, setDraft] = useState<Row[]>([]);
  const [attempt, setAttemptState] = useState<Row | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  const uid = currentUser?.id;
  const select = (value: TableLocator | null) => {
    if (value && value.branch === locator?.branch && value.code === locator.code) return;
    generation.current++;
    setBusy(false);
    setLocator(value);
    setParticipant(null);
    setDraft([]);
    setAttemptState(null);
    setError('');
    const url = new URL(window.location.href);
    for (const key of ['branch', 'branch_id', 'session', 'code']) url.searchParams.delete(key);
    if (value) {
      setActiveBranchId(value.branch);
      url.searchParams.set('branch', value.branch);
      url.searchParams.set('session', value.code);
    }
    url.hash = '';
    window.history.replaceState(null, '', url.pathname + url.search);
  };
  const attemptKey =
    uid && locator && participant?.id
      ? `dineflow:order-attempt:${uid}:${locator.branch}:${participant.id}`
      : null;
  const setAttempt = (value: Row | null) => {
    setAttemptState(value);
    if (attemptKey) {
      if (value) sessionStorage.setItem(attemptKey, JSON.stringify({ ...value, draft }));
      else sessionStorage.removeItem(attemptKey);
    }
  };
  const locationChanged = useEffectEvent(() => {
    const value = parseTableLocator(window.location.href);
    if (value) select(value);
  });
  useEffect(() => {
    generation.current++;
    setBusy(false);
    setParticipant(null);
    setDraft([]);
    setAttemptState(null);
    setError('');
    const update = () => locationChanged();
    window.addEventListener('dineflow:table-link', update);
    window.addEventListener('hashchange', update);
    return () => {
      generation.current++;
      window.removeEventListener('dineflow:table-link', update);
      window.removeEventListener('hashchange', update);
    };
  }, [uid]);
  useEffect(() => {
    if (!attemptKey) return;
    try {
      const cached = JSON.parse(sessionStorage.getItem(attemptKey) ?? 'null');
      if (
        cached &&
        /^[a-f0-9]{32}$/.test(cached.key) &&
        cached.body?.branch_id === locator?.branch &&
        Array.isArray(cached.draft)
      ) {
        setAttemptState(cached);
        setDraft(cached.draft);
      }
    } catch {
      sessionStorage.removeItem(attemptKey);
    }
  }, [attemptKey, locator?.branch]);
  const join = async (value?: TableLocator) => {
    const target = value ?? locator;
    if (!api || !target || !uid || busy) return;
    if (value && (value.branch !== locator?.branch || value.code !== locator?.code)) select(value);
    setBusy(true);
    setError('');
    const stamp = generation.current;
    try {
      const result = await api.request<{ data: Row }>('customer/join', {
        method: 'POST',
        identityOnly: true,
        body: { branch_id: target.branch, code: target.code },
      });
      if (stamp === generation.current) {
        if (participant && participant.id !== result.data.id) {
          setDraft([]);
          setAttemptState(null);
        }
        setParticipant(result.data);
        setActiveBranchId(target.branch);
      }
    } catch (e) {
      if (stamp === generation.current) setError(apiError(e));
    } finally {
      if (stamp === generation.current) setBusy(false);
    }
  };
  useEffect(() => {
    if (!api || !uid || !locator || participant?.status !== 'pending') return;
    const cancel = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try {
        const result = await api.request<{ data: Row }>('customer/join', {
          method: 'POST',
          identityOnly: true,
          signal: cancel.signal,
          body: { branch_id: locator.branch, code: locator.code },
        });
        if (!cancel.signal.aborted) {
          setParticipant(result.data);
          setError('');
          if (result.data.status === 'pending') timer = setTimeout(poll, 8000);
        }
      } catch (e) {
        if (!cancel.signal.aborted) {
          setError(apiError(e));
          timer = setTimeout(poll, 15000);
        }
      }
    };
    timer = setTimeout(poll, 8000);
    return () => {
      cancel.abort();
      clearTimeout(timer);
    };
  }, [api, uid, locator, participant?.status]);
  return (
    <Context.Provider
      value={{
        locator,
        select,
        participant,
        join,
        error,
        busy,
        draft,
        setDraft,
        attempt,
        setAttempt,
        clear: () => {
          setDraft([]);
          setAttempt(null);
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useTableSession() {
  const context = useContext(Context);
  if (!context) throw new Error('Missing table session');
  return context;
}
