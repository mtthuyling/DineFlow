import { useAction, useResource, type Row } from '../shared/apiHooks';
import { Heading, money, Status } from '../shared/ui';
export function ServiceDesk({ branch }: { branch: string }) {
  const prefix = `branches/${encodeURIComponent(branch)}`;
  const result = useResource<{ data: { participants: Row[]; support: Row[]; payments: Row[] } }>(
    branch ? `${prefix}/service-desk` : null,
    { poll: 8000, notify: 'Có thay đổi trong yêu cầu khách hoặc thanh toán.' },
  );
  const action = useAction();
  const d = result.data?.data;
  const confirmPayment = (payment: Row) => {
    if (
      !confirm(
        `${payment.table_name} • ${money(payment.amount)}\n${payment.method === 'cash' ? 'Chỉ xác nhận khi đã nhận đủ tiền mặt.' : 'Đối chiếu số tiền, nội dung chuyển khoản và giao dịch ngân hàng thực tế trước khi xác nhận.'}`,
      )
    )
      return;
    const transaction =
      payment.method === 'bank'
        ? prompt('Mã giao dịch ngân hàng đã đối chiếu (bắt buộc):')?.trim()
        : undefined;
    if (payment.method === 'bank' && !transaction) return;
    void action.run(
      (api) =>
        api.request(`${prefix}/payments/${payment.id}/confirm`, {
          method: 'POST',
          body: {
            verified: true,
            ...(transaction ? { transaction_id: transaction, amount: payment.amount } : {}),
          },
        }),
      result.refresh,
    );
  };
  return (
    <>
      <Heading
        title="Thanh toán và yêu cầu khách"
        description="Chỉ xác nhận sau khi kiểm tra thực tế"
      />
      <Status loading={result.loading} error={result.error} retry={result.refresh} />
      {action.error && (
        <p className="df-error" role="alert">
          {action.error}
        </p>
      )}
      <section className="df-panel">
        <h2>Khách chờ vào bàn {d?.participants.length ? `(${d.participants.length})` : ''}</h2>
        <Status empty={d?.participants.length === 0} />
        {d?.participants.map((p) => (
          <div className="df-list-row" key={p.id}>
            <div>
              <strong>{p.name}</strong>
              <p>{p.table_name}</p>
            </div>
            <div className="df-actions">
              {['approved', 'revoked'].map((status) => (
                <button
                  key={status}
                  disabled={action.busy}
                  onClick={() =>
                    action.run(
                      (api) =>
                        api.request(`${prefix}/participants/${p.id}`, {
                          method: 'PATCH',
                          body: { status },
                        }),
                      result.refresh,
                    )
                  }
                >
                  {status === 'approved' ? 'Duyệt khách' : 'Từ chối'}
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>
      <section className="df-panel">
        <h2>Yêu cầu phục vụ</h2>
        <Status empty={d?.support.length === 0} />
        {d?.support.map((s) => (
          <div className="df-list-row" key={s.id}>
            <div>
              <strong>{s.table_name}</strong>
              <p>{s.note}</p>
            </div>
            <button
              disabled={action.busy}
              onClick={() =>
                action.run(
                  (api) => api.request(`${prefix}/support/${s.id}/resolve`, { method: 'POST' }),
                  result.refresh,
                )
              }
            >
              Đã xử lý
            </button>
          </div>
        ))}
      </section>
      <section className="df-panel">
        <h2>Chờ xác minh thanh toán</h2>
        <Status empty={d?.payments.length === 0} />
        {d?.payments.map((p) => (
          <article className="df-list-row" key={p.id}>
            <div>
              <strong>
                {p.table_name} • {money(p.amount)}
              </strong>
              <p>
                {p.method === 'cash' ? 'Tiền mặt' : 'Chuyển khoản'} • {p.reference}
              </p>
              {p.is_demo && <p className="df-note">Dữ liệu thanh toán thử nghiệm</p>}
            </div>
            <div className="df-actions">
              <button
                className="df-primary"
                disabled={action.busy}
                onClick={() => confirmPayment(p)}
              >
                Kiểm tra và xác nhận
              </button>
              <button
                disabled={action.busy}
                onClick={() => {
                  if (confirm('Hủy yêu cầu thanh toán này?'))
                    void action.run(
                      (api) => api.request(`${prefix}/payments/${p.id}/cancel`, { method: 'POST' }),
                      result.refresh,
                    );
                }}
              >
                Hủy yêu cầu
              </button>
            </div>
          </article>
        ))}
      </section>
    </>
  );
}
