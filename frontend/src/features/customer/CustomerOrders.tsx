import { useState } from 'react';
import { useTableSession } from './TableSession';
import { useAction, useResource, type Row } from '../shared/apiHooks';
import { Badge, Heading, Modal, money, Status } from '../shared/ui';
import QRCode from 'qrcode';
import { useEffect } from 'react';
export function CustomerOrders({ payments = false }: { payments?: boolean }) {
  const table = useTableSession();
  const token = table.participant?.code;
  const result = useResource<{ data: Row }>(token ? 'customer/session' : null, {
    identityOnly: true,
    participant: token,
    poll: 8000,
    notify: 'Tiến độ đơn hoặc thanh toán của bàn vừa cập nhật.',
  });
  const action = useAction();
  const [note, setNote] = useState('');
  const [qr, setQr] = useState('');
  const d = result.data?.data;
  useEffect(() => {
    let valid = true;
    setQr('');
    if (d?.payment?.qr_payload)
      QRCode.toDataURL(d.payment.qr_payload, { width: 360, margin: 2 })
        .then((url) => {
          if (valid) setQr(url);
        })
        .catch(() => {});
    return () => {
      valid = false;
    };
  }, [d?.payment?.qr_payload]);
  if (!token)
    return (
      <section className="df-panel">
        <Heading title={payments ? 'Thanh toán' : 'Đơn của bàn'} />
        <p>Quét QR bàn, đăng nhập và chờ nhân viên duyệt để xem dữ liệu của bàn.</p>
        {table.participant?.status === 'pending' && <p role="status">Đang chờ phục vụ xác nhận.</p>}
        {table.locator && (
          <button disabled={table.busy} onClick={() => table.join()}>
            Kiểm tra yêu cầu vào bàn
          </button>
        )}
        {table.error && <p role="alert">{table.error}</p>}
      </section>
    );
  return (
    <>
      <Heading title={payments ? 'Thanh toán hóa đơn' : 'Đơn của bàn'} description={d?.table_name}>
        <button onClick={result.refresh}>Tải lại</button>
      </Heading>
      <Status loading={result.loading} error={result.error} retry={result.refresh} />
      {action.error && (
        <p role="alert" className="df-error">
          {action.error}
        </p>
      )}
      {d && (
        <>
          {d.closed && (
            <div className="df-state">
              <p>Phiên bàn đã đóng. Bạn có thể xem lịch sử riêng trong Cá nhân.</p>
            </div>
          )}
          <section className="df-panel">
            <p>
              Tổng các đơn hợp lệ <strong>{money(d.total)}</strong>
            </p>
            <p className="df-large-total">Còn thanh toán: {money(d.unpaid_total)}</p>
          </section>
          {payments ? (
            <section className="df-panel">
              <h2>Phương thức thanh toán</h2>
              {!d.closed &&
                (!d.payment || d.payment.status === 'cancelled') &&
                d.unpaid_total > 0 && (
                  <div className="df-actions">
                    {['cash', 'bank'].map((method) => (
                      <button
                        className="df-primary"
                        disabled={action.busy}
                        key={method}
                        onClick={() =>
                          action.run(
                            (api) =>
                              api.request('customer/payments', {
                                method: 'POST',
                                identityOnly: true,
                                participant: token,
                                body: { method },
                              }),
                            result.refresh,
                          )
                        }
                      >
                        {method === 'cash' ? 'Yêu cầu trả tiền mặt' : 'Xem VietQR chuyển khoản'}
                      </button>
                    ))}
                  </div>
                )}
              {d.payment && (
                <>
                  <Badge status={d.payment.status} />
                  <p>
                    Số tiền: <strong>{money(d.payment.amount)}</strong>
                  </p>
                  <p>
                    Nội dung: <strong>{d.payment.reference}</strong>
                  </p>
                  {d.payment.is_demo && (
                    <p className="df-note">
                      Đây là cấu hình thanh toán thử nghiệm, không dùng thông tin này để chuyển tiền
                      thực.
                    </p>
                  )}
                  {d.payment.method === 'bank' && d.payment.status === 'pending' && (
                    <>
                      {d.payment.bank ? (
                        <>
                          <p>
                            {d.payment.bank.name} • {d.payment.bank.account}
                          </p>
                          {qr && (
                            <img className="df-qr" src={qr} alt="VietQR cho hóa đơn hiện tại" />
                          )}
                          <p>
                            Nhà hàng sẽ đối chiếu giao dịch trước khi xác nhận. Không tự coi hóa đơn
                            đã thanh toán khi bạn chuyển khoản.
                          </p>
                        </>
                      ) : (
                        <p role="alert">
                          Chi nhánh chưa có thông tin ngân hàng hợp lệ. Hãy liên hệ phục vụ.
                        </p>
                      )}
                    </>
                  )}
                  {d.can_cancel_payment && d.payment.status === 'pending' && (
                    <button
                      disabled={action.busy}
                      onClick={() => {
                        if (confirm('Hủy yêu cầu thanh toán?'))
                          void action.run(
                            (api) =>
                              api.request(`customer/payments/${d.payment.id}/cancel`, {
                                method: 'POST',
                                identityOnly: true,
                                participant: token,
                              }),
                            result.refresh,
                          );
                      }}
                    >
                      Hủy yêu cầu
                    </button>
                  )}
                </>
              )}
            </section>
          ) : (
            <>
              <div className="df-order-grid">
                {d.orders.map((order: Row) => (
                  <Receipt key={order.id} order={order} />
                ))}
              </div>
              <Status empty={!d.orders.length} />
              {d.orders.length > 0 && (
                <button
                  disabled={action.busy}
                  onClick={() =>
                    action.run(async (api) => {
                      const push = await import('../../lib/push');
                      const registration = await push.enablePush(api);
                      for (const order of d.orders.filter(
                        (o: Row) => !['paid', 'cancelled'].includes(o.status),
                      ))
                        await api.request(`orders/${order.id}/push`, {
                          method: 'POST',
                          identityOnly: true,
                          participant: token,
                          body: { branch_id: d.branch_id, token: registration },
                        });
                    })
                  }
                >
                  Nhận thông báo tiến độ các đơn của bàn
                </button>
              )}
              {!d.closed && (
                <form
                  className="df-panel df-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void action.run(
                      (api) =>
                        api.request('customer/support', {
                          method: 'POST',
                          identityOnly: true,
                          participant: token,
                          body: { note },
                        }),
                      () => {
                        setNote('');
                        result.refresh();
                      },
                    );
                  }}
                >
                  <h2>Cần nhà hàng hỗ trợ?</h2>
                  <label>
                    Nội dung
                    <textarea
                      maxLength={300}
                      required
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Thêm nước, khăn giấy, hỗ trợ món ăn…"
                    />
                  </label>
                  <button disabled={action.busy || !note.trim()}>Gọi phục vụ</button>
                </form>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
export function Receipt({ order }: { order: Row }) {
  return (
    <article className="df-panel df-order-ticket">
      <header>
        <div>
          <span className="df-eyebrow">{order.table_name}</span>
          <h2>#{order.queue?.label ?? order.id.slice(-6)}</h2>
        </div>
        <Badge status={order.status} />
      </header>
      {order.queue?.orders_ahead != null && (
        <p>{order.queue.orders_ahead} đơn đang chờ trước đơn của bạn</p>
      )}
      {order.queue?.estimated_wait_minutes != null && (
        <p>Dự kiến: {order.queue.estimated_wait_minutes} phút (dựa trên dữ liệu bếp)</p>
      )}
      <ul className="df-order-lines">
        {order.items?.map((item: Row) => (
          <li key={item.id}>
            <div>
              <strong>
                {item.quantity} × {item.name}
              </strong>
              {item.options?.note && <p>{item.options.note}</p>}
              {item.options?.size && <p>{item.options.size.name}</p>}
              {item.options?.toppings?.length > 0 && (
                <p>{item.options.toppings.map((t: Row) => t.name).join(', ')}</p>
              )}
            </div>
            <span>{money(item.total)}</span>
          </li>
        ))}
      </ul>
      <strong className="df-order-total">{money(order.total)}</strong>
    </article>
  );
}
export function OrderDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const result = useResource<{ data: Row }>(`customer/orders/${encodeURIComponent(id)}`, {
    identityOnly: true,
  });
  return (
    <Modal title="Chi tiết đơn đã đặt" onClose={onClose}>
      <Status loading={result.loading} error={result.error} retry={result.refresh} />
      {result.data && <Receipt order={result.data.data} />}
    </Modal>
  );
}
