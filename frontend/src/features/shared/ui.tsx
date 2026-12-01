import { useEffect, useRef, type ReactNode } from 'react';
import { AlertCircle, RefreshCw, X, Inbox } from 'lucide-react';
export const money = (value: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value ?? 0);
export const dateTime = (value: string) =>
  new Date(/Z$|[+-]\d\d:\d\d$/.test(value) ? value : value.replace(' ', 'T') + 'Z').toLocaleString(
    'vi-VN',
  );
export const stateLabel: Record<string, string> = {
  pending_confirm: 'Chờ xác nhận',
  received: 'Đã nhận',
  preparing: 'Đang chế biến',
  item_completed: 'Sẵn sàng',
  serving: 'Đang phục vụ',
  served: 'Đã phục vụ',
  paid: 'Đã thanh toán',
  cancelled: 'Đã hủy',
  pending: 'Chờ xử lý',
  approved: 'Đã duyệt',
  ready: 'Hoàn thành',
  active: 'Hoạt động',
  locked: 'Đã khóa',
};
export function Status({
  loading,
  error,
  empty,
  retry,
}: {
  loading?: boolean;
  error?: string;
  empty?: boolean;
  retry?: () => void;
}) {
  if (loading)
    return (
      <div className="df-skeleton" role="status" aria-label="Đang tải dữ liệu">
        <div />
        <div />
        <div />
      </div>
    );
  if (error)
    return (
      <div className="df-state" role="alert">
        <AlertCircle />
        <p>{error}</p>
        {retry && (
          <button onClick={retry}>
            <RefreshCw size={16} />
            Thử lại
          </button>
        )}
      </div>
    );
  if (empty)
    return (
      <div className="df-state">
        <Inbox />
        <p>Chưa có dữ liệu phù hợp.</p>
      </div>
    );
  return null;
}
export function Heading({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <header className="df-page-heading">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      <div className="df-actions">{children}</div>
    </header>
  );
}
export function Badge({ status }: { status: string }) {
  return <span className={`df-badge df-badge-${status}`}>{stateLabel[status] ?? status}</span>;
}
export function Pagination({
  page,
  last,
  onChange,
}: {
  page: number;
  last: number;
  onChange: (page: number) => void;
}) {
  return (
    <nav className="df-pagination" aria-label="Phân trang">
      <button disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Trước
      </button>
      <span>
        {page}/{last || 1}
      </span>
      <button disabled={page >= last} onClick={() => onChange(page + 1)}>
        Sau
      </button>
    </nav>
  );
}
export function Modal({
  title,
  children,
  onClose,
  busy = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      className="df-dialog"
      ref={dialog}
      aria-label={title}
      onCancel={(event) => {
        if (busy) event.preventDefault();
        else onClose();
      }}
    >
      <header>
        <h2>{title}</h2>
        <button aria-label="Đóng" disabled={busy} onClick={onClose}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  );
}
