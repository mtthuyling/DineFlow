import { Capacitor } from '@capacitor/core';
import { useEffect, useState } from 'react';
import { QrCode, Plus, RefreshCw, Users } from 'lucide-react';
import QRCode from 'qrcode';
import { useAuth } from '../../context/AuthContext';
import { useTableSession } from '../customer/TableSession';
import { tableLink } from '../../lib/tableLocator';
import { useAction, useResource, type Page, type Row } from '../shared/apiHooks';
import { Heading, Modal, money, Pagination, Status } from '../shared/ui';
export function TablesPanel({ branch, onOrder }: { branch: string; onOrder: () => void }) {
  const { currentRole } = useAuth();
  const customer = useTableSession();
  const prefix = `branches/${encodeURIComponent(branch)}/tables`;
  const [page, setPage] = useState(1);
  const result = useResource<Page>(branch ? prefix : null, { query: { page }, poll: 10000 });
  const action = useAction();
  const [editing, setEditing] = useState<Row | null>(null);
  const [qr, setQr] = useState('');
  const [image, setImage] = useState('');
  const [qrName, setQrName] = useState('');
  const [localError, setLocalError] = useState('');
  const configure = ['admin', 'manager'].includes(currentRole);
  const serve = ['staff', 'manager'].includes(currentRole);
  useEffect(() => {
    let alive = true;
    if (qr)
      QRCode.toDataURL(qr, { width: 400, margin: 2 })
        .then((value) => {
          if (alive) setImage(value);
        })
        .catch(() => setLocalError('Không thể tạo ảnh QR.'));
    return () => {
      alive = false;
    };
  }, [qr]);
  const getLocator = async (api: Parameters<Parameters<typeof action.run>[0]>[0], table: Row) => {
    const response = await api.request<{ data: { code: string } }>(`${prefix}/${table.id}/qr`, {
      method: 'POST',
    });
    return { branch, code: response.data.code };
  };
  return (
    <>
      <Heading
        title="Bàn và phiên phục vụ"
        description="Mỗi bàn có mã QR riêng; phiên đóng sẽ mất quyền đặt món"
      >
        <button onClick={result.refresh}>
          <RefreshCw size={16} />
          Tải lại
        </button>
        {configure && (
          <button
            className="df-primary"
            onClick={() => setEditing({ name: '', capacity: 4, active: true })}
          >
            <Plus size={16} />
            Thêm bàn
          </button>
        )}
      </Heading>
      <Status
        loading={result.loading}
        error={result.error}
        empty={result.data?.data.length === 0}
        retry={result.refresh}
      />
      {(action.error || localError) && (
        <p role="alert" className="df-error">
          {action.error || localError}
        </p>
      )}
      <div className="df-table-grid">
        {result.data?.data.map((table) => (
          <article
            className={`df-panel df-table-card ${table.session_id ? 'is-occupied' : ''}`}
            key={table.id}
          >
            <header>
              <h2>{table.name}</h2>
              <span className="df-badge">
                {!table.active ? 'Ngừng sử dụng' : table.session_id ? 'Đang phục vụ' : 'Còn trống'}
              </span>
            </header>
            <p>
              <Users size={14} /> {table.capacity} khách
            </p>
            {table.session_id && (
              <p>
                {table.item_count} phần • Còn thu {money(table.balance)}
              </p>
            )}
            {table.attention && (
              <p className="df-note">
                {
                  (
                    {
                      payment: 'Chờ thanh toán',
                      support: 'Khách cần hỗ trợ',
                      ready: 'Có món sẵn sàng',
                      new_order: 'Có đơn mới',
                      cooking: 'Đang chế biến',
                    } as Row
                  )[table.attention]
                }
              </p>
            )}
            <div className="df-actions">
              {table.active && (
                <button
                  disabled={action.busy}
                  onClick={() =>
                    action.run(async (api) => {
                      const locator = await getLocator(api, table);
                      if (Capacitor.isNativePlatform() && !import.meta.env.VITE_ORDER_WEB_URL)
                        throw new Error('Chưa cấu hình tên miền Web để tạo QR trên ứng dụng.');
                      const url = tableLink(
                        import.meta.env.VITE_ORDER_WEB_URL || window.location.origin,
                        locator,
                        import.meta.env.PROD && import.meta.env.MODE !== 'development',
                      );
                      setQrName(table.name);
                      setImage('');
                      setQr(url);
                    })
                  }
                >
                  <QrCode size={16} />
                  QR bàn
                </button>
              )}
              {serve && table.active && !table.session_id && (
                <button
                  className="df-primary"
                  disabled={action.busy}
                  onClick={() =>
                    action.run(
                      (api) => api.request(`${prefix}/${table.id}/sessions`, { method: 'POST' }),
                      result.refresh,
                    )
                  }
                >
                  Mở phiên
                </button>
              )}
              {serve && table.session_id && (
                <button
                  disabled={action.busy}
                  onClick={() =>
                    action.run(async (api) => {
                      const locator = await getLocator(api, table);
                      await customer.join(locator);
                      onOrder();
                    })
                  }
                >
                  Gọi thêm món
                </button>
              )}
              {serve && table.session_id && (
                <button
                  disabled={action.busy}
                  onClick={() => {
                    if (
                      confirm(
                        'Đóng phiên bàn? Server chỉ cho phép khi đã thanh toán và hoàn tất đơn.',
                      )
                    )
                      void action.run(
                        (api) =>
                          api.request(`${prefix}/${table.id}/sessions/${table.session_id}/close`, {
                            method: 'POST',
                          }),
                        result.refresh,
                      );
                  }}
                >
                  Đóng phiên
                </button>
              )}
              {configure && (
                <button disabled={action.busy} onClick={() => setEditing(table)}>
                  Sửa bàn
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      {result.data && (
        <Pagination page={page} last={result.data.meta.last_page} onChange={setPage} />
      )}
      {editing && (
        <Modal
          title={editing.id ? 'Sửa bàn' : 'Thêm bàn'}
          onClose={() => setEditing(null)}
          busy={action.busy}
        >
          <form
            className="df-form"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await action.run(
                (api) =>
                  api.request(editing.id ? `${prefix}/${editing.id}` : prefix, {
                    method: editing.id ? 'PATCH' : 'POST',
                    body: {
                      name: editing.name,
                      capacity: Number(editing.capacity),
                      active: editing.active,
                    },
                  }),
                result.refresh,
              );
              if (ok) setEditing(null);
            }}
          >
            <label>
              Tên bàn
              <input
                required
                maxLength={80}
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              />
            </label>
            <label>
              Số khách
              <input
                required
                type="number"
                min={1}
                max={50}
                value={editing.capacity}
                onChange={(e) => setEditing({ ...editing, capacity: e.target.value })}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={!!editing.active}
                onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
              />
              Đang sử dụng
            </label>
            {action.error && <p role="alert">{action.error}</p>}
            <button className="df-primary" disabled={action.busy}>
              Lưu bàn
            </button>
          </form>
        </Modal>
      )}
      {qr && (
        <Modal title={`QR • ${qrName}`} onClose={() => setQr('')}>
          <p>Khách quét để mở đúng bàn, đăng nhập và chờ phục vụ duyệt.</p>
          {image && <img className="df-qr" src={image} alt={`Mã QR ${qrName}`} />}
          <div className="df-actions">
            <button
              onClick={() =>
                navigator.clipboard
                  .writeText(qr)
                  .then(() =>
                    window.dispatchEvent(
                      new CustomEvent('dineflow:toast', { detail: 'Đã sao chép liên kết bàn.' }),
                    ),
                  )
                  .catch(() =>
                    setLocalError('Trình duyệt không cho sao chép; dùng liên kết bên dưới.'),
                  )
              }
            >
              Sao chép liên kết
            </button>
            {image && (
              <a className="df-button" href={image} download={`dineflow-${qrName}.png`}>
                Tải QR
              </a>
            )}
          </div>
          <a href={qr} target="_blank" rel="noreferrer">
            Mở liên kết bàn
          </a>
        </Modal>
      )}
    </>
  );
}
