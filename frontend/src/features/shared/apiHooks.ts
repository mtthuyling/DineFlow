import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { ApiError, type ApiClient } from '../../lib/apiClient';

export type Row = Record<string, any>;
export interface Page<T = Row> {
  data: T[];
  meta: { last_page: number };
}
export function apiError(error: unknown): string {
  if (error instanceof DOMException && error.name === 'TimeoutError')
    return 'Chưa nhận được phản hồi. Kiểm tra kết nối rồi tải lại; đơn đang gửi cần được kiểm tra bằng cùng mã yêu cầu.';
  if (error instanceof ApiError) {
    if (error.status === 403)
      return 'Không có quyền hoặc phiên bàn chưa được duyệt. Hãy tải lại quyền và kiểm tra chi nhánh.';
    if (error.status === 409)
      return 'Dữ liệu hoặc trạng thái đã thay đổi. Tải lại trước khi thử tiếp.';
    if (error.status === 422) {
      const details = error.body as { errors?: Record<string, string[]> };
      return details.errors
        ? Object.values(details.errors).flat().join(' ')
        : 'Dữ liệu chưa hợp lệ. Kiểm tra thông tin đã nhập.';
    }
  }
  return error instanceof Error ? error.message : 'Không thể hoàn thành yêu cầu.';
}
export function useResource<T>(
  path: string | null,
  options: {
    public?: boolean;
    identityOnly?: boolean;
    participant?: string;
    query?: Record<string, string | number | undefined>;
    poll?: number;
    allPages?: boolean;
    notify?: string;
  } = {},
) {
  const { api, currentRole, currentUser } = useAuth();
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({
    loading: !!path,
  });
  const [version, setVersion] = useState(0);
  const key = JSON.stringify(options);
  useEffect(() => {
    if (!path) {
      setState({ loading: false });
      return;
    }
    if (!api) {
      setState({ loading: false, error: 'Chưa cấu hình VITE_API_URL Laravel cho môi trường này.' });
      return;
    }
    const cancel = new AbortController();
    let previous: string | undefined;
    let inFlight = false;
    let queued = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const settings = JSON.parse(key) as typeof options;
    const load = async () => {
      if (inFlight) {
        queued = true;
        return;
      }
      inFlight = true;
      try {
        let data: T = await api.request<T>(path, { ...settings, signal: cancel.signal });
        if (settings.allPages) {
          const first = data as Page;
          const rows = [...first.data];
          for (let page = 2; page <= first.meta.last_page; page++) {
            const next = await api.request<Page>(path, {
              ...settings,
              query: { ...settings.query, page },
              signal: cancel.signal,
            });
            rows.push(...next.data);
          }
          data = { ...first, data: rows, meta: { last_page: 1 } } as T;
        }
        if (!cancel.signal.aborted) {
          const snapshot = JSON.stringify(data, (key, value) =>
            key === 'updated_at' || key === 'wait_minutes' ? undefined : value,
          );
          if (settings.notify && previous && snapshot !== previous)
            window.dispatchEvent(new CustomEvent('dineflow:toast', { detail: settings.notify }));
          previous = snapshot;
          setState({ data, loading: false });
        }
      } catch (error) {
        if (!cancel.signal.aborted) setState({ error: apiError(error), loading: false });
      } finally {
        inFlight = false;
        if (!cancel.signal.aborted) {
          if (queued) {
            queued = false;
            void load();
          } else if (settings.poll) timer = setTimeout(load, settings.poll);
        }
      }
    };
    const changed = () => {
      clearTimeout(timer);
      void load();
    };
    window.addEventListener('dineflow:data-updated', changed);
    setState({ loading: true });
    void load();
    return () => {
      cancel.abort();
      clearTimeout(timer);
      window.removeEventListener('dineflow:data-updated', changed);
    };
  }, [api, path, key, version, currentRole, currentUser?.id]);
  const refresh = useCallback(() => setVersion((n) => n + 1), []);
  return { ...state, refresh };
}
export function useAction() {
  const { api } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  async function run(action: (api: ApiClient) => Promise<unknown>, after?: () => void) {
    if (!api || pending.current) return false;
    if (!navigator.onLine || document.documentElement.dataset.offline === 'true') {
      setError('Đang mất kết nối. Hãy kết nối lại trước khi gửi thao tác.');
      return false;
    }
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await action(api);
      after?.();
      window.dispatchEvent(
        new CustomEvent('dineflow:toast', { detail: 'Đã cập nhật dữ liệu trên hệ thống.' }),
      );
      return true;
    } catch (e) {
      setError(apiError(e));
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return { busy, error, run, clear: () => setError('') };
}
