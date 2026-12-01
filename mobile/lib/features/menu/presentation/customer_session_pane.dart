import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:qr_flutter/qr_flutter.dart';

import '../../../core/authorized_api.dart';
import '../../../core/dine_widgets.dart';
import '../../../core/ui_errors.dart';
import '../../../l10n/app_localizations.dart';
import '../../operations/data/order_models.dart';
import '../data/cart.dart';
import '../data/customer_session.dart';
import '../data/table_entry.dart';
import 'order_tracking_sheet.dart';

class CustomerSessionPane extends ConsumerStatefulWidget {
  const CustomerSessionPane({super.key, required this.tab});
  final int tab;
  @override
  ConsumerState<CustomerSessionPane> createState() =>
      _CustomerSessionPaneState();
}

class _CustomerSessionPaneState extends ConsumerState<CustomerSessionPane> {
  bool busy = false;
  Future<void> send(String path, Json data) async {
    final entry = ref.read(tableEntryProvider);
    if (entry == null || busy) return;
    setState(() => busy = true);
    try {
      await ref
          .read(tableOrderApiProvider)
          .sessionRequest('POST', path, entry.code, data: data);
      if (mounted) ref.invalidate(customerSessionProvider);
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(errorMessage(AppLocalizations.of(context), error)),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppLocalizations.of(context);
    final entry = ref.watch(tableEntryProvider);
    if (entry == null) {
      return const Center(
        child: Padding(
          padding: EdgeInsets.all(24),
          child: Text(
            'Quét mã QR trên bàn để xem đơn, thanh toán hoặc gọi nhân viên.',
            textAlign: TextAlign.center,
          ),
        ),
      );
    }
    return ref
        .watch(customerSessionProvider)
        .when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (error, _) => requestFailed(
            context,
            error,
            () => ref.invalidate(customerSessionProvider),
          ),
          data: (session) {
            if (session == null) return const SizedBox.shrink();
            final orders = (session['orders'] as List)
                .cast<Json>()
                .map(OperationalOrder.fromJson)
                .toList();
            final payment = session['payment'] as Json?;
            final unpaid = session['unpaid_total'] as int;
            final settled = orders.every(
              (o) => {'served', 'paid', 'cancelled'}.contains(o.status),
            );
            final pending = session['service_requests'] as List;
            return Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 720),
                child: RefreshIndicator(
                  onRefresh: () async {
                    ref.invalidate(customerSessionProvider);
                    await ref.read(customerSessionProvider.future);
                  },
                  child: ListView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.all(16),
                    children: [
                      Text(
                        session['table_name'] as String,
                        style: Theme.of(context).textTheme.labelLarge,
                      ),
                      Text(
                        ['', 'Đơn của bàn', 'Thanh toán', 'Hỗ trợ'][widget.tab],
                        style: Theme.of(context).textTheme.headlineMedium,
                      ),
                      const SizedBox(height: 16),
                      if (widget.tab == 1) ...[
                        if (orders.isEmpty)
                          const Text(
                            'Bàn chưa gọi món. Chọn món trong thực đơn để bắt đầu.',
                          ),
                        for (final order in orders.reversed)
                          Card(
                            margin: const EdgeInsets.only(bottom: 12),
                            child: Padding(
                              padding: const EdgeInsets.all(16),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    order.queue?.label == null
                                        ? s.queueNotAccepted
                                        : 'Phiếu bếp #${order.queue!.label}',
                                    style: Theme.of(context)
                                        .textTheme
                                        .titleLarge,
                                  ),
                                  DinePill(orderStatusLabel(s, order.status)),
                                  if (order.queue case final q?) ...[
                                    if (q.ready)
                                      Text(s.statusReady)
                                    else if (q.nearTurn)
                                      const Text('Sắp đến lượt bàn của bạn'),
                                    if (q.ahead != null)
                                      Text(s.queueAhead(q.ahead!)),
                                    if (q.minutes != null)
                                      Text('Ước tính ${q.minutes} phút')
                                    else if (q.ahead != null)
                                      Text(s.queueInsufficientHistory),
                                    if (q.updatedAt != null)
                                      Text(
                                        'Cập nhật ${TimeOfDay.fromDateTime(q.updatedAt!.toLocal()).format(context)}',
                                      ),
                                  ],
                                  const Divider(),
                                  for (final item in order.items)
                                    Text(
                                      '${item.quantity} × ${item.name} · ${orderStatusLabel(s, item.status)}',
                                    ),
                                  Text(money(context, order.total ?? 0)),
                                  SelectableText(
                                    order.id,
                                    style: Theme.of(context)
                                        .textTheme
                                        .bodySmall,
                                  ),
                                  TextButton(
                                    onPressed: () => showOrderTracking(
                                      context,
                                      OrderTracking(
                                        branch: entry.branch,
                                        code: entry.code,
                                        id: order.id,
                                      ),
                                    ),
                                    child: Text(s.trackOrder),
                                  ),
                                ],
                              ),
                            ),
                          ),
                      ] else if (widget.tab == 2) ...[
                        Text(
                          'Tổng tiền của bàn  ${money(context, session['total'] as int)}',
                        ),
                        Text(
                          'Còn phải trả  ${money(context, unpaid)}',
                          style: Theme.of(context).textTheme.titleLarge,
                        ),
                        if (orders.any((order) => order.status != 'cancelled'))
                          ExpansionTile(
                            tilePadding: EdgeInsets.zero,
                            title: const Text('Chi tiết hóa đơn'),
                            children: [
                              for (final order in orders)
                                if (order.status != 'cancelled')
                                  for (final item in order.items)
                                    if (item.status != 'cancelled' &&
                                        item.unitPrice != null &&
                                        item.total != null)
                                      ListTile(
                                        contentPadding: EdgeInsets.zero,
                                        title: Text(item.name),
                                        subtitle: Text(
                                          [
                                            '${item.quantity} × ${money(context, item.unitPrice!)}',
                                            if (item.description(s).isNotEmpty)
                                              item.description(s),
                                          ].join(' · '),
                                        ),
                                        trailing: Text(
                                          money(context, item.total!),
                                        ),
                                      ),
                            ],
                          ),
                        if (payment == null) ...[
                          if (unpaid > 0)
                            const Text('Chưa thanh toán')
                          else if (orders.any(
                            (order) => order.status == 'paid',
                          ))
                            const Text('Đã thanh toán'),
                          if (unpaid > 0 && !settled)
                            const Text(
                              'Bạn có thể thanh toán sau khi nhân viên đã phục vụ đủ món.',
                            ),
                          const SizedBox(height: 16),
                          for (final method in ['cash', 'bank'])
                            Padding(
                              padding: const EdgeInsets.only(bottom: 8),
                              child: FilledButton.icon(
                                icon: Icon(
                                  method == 'cash'
                                      ? Icons.payments
                                      : Icons.qr_code,
                                ),
                                label: Text(
                                  method == 'cash'
                                      ? 'Trả tiền mặt'
                                      : 'Chuyển khoản VietQR',
                                ),
                                onPressed:
                                    busy ||
                                        !settled ||
                                        unpaid == 0 ||
                                        session['closed'] == true
                                    ? null
                                    : () => send('customer/payments', {
                                        'method': method,
                                      }),
                              ),
                            ),
                        ] else ...[
                          const Divider(),
                          Text(
                            payment['status'] == 'pending'
                                ? 'Đang chờ nhân viên xác nhận'
                                : switch (payment['status']) {
                                    'paid' => 'Đã thanh toán',
                                    'refunded' => 'Đã hoàn tiền',
                                    'partially_refunded' => 'Đã hoàn một phần',
                                    _ => 'Đã hủy',
                                  },
                          ),
                          SelectableText(
                            '${payment['reference']} · ${money(context, payment['amount'] as int)}',
                          ),
                          if (payment['qr_payload'] != null &&
                              payment['status'] == 'pending') ...[
                            if (payment['is_demo'] == true)
                              const Text(
                                'Tài khoản demo · Không chuyển tiền thật',
                                style: TextStyle(fontWeight: FontWeight.bold),
                              ),
                            Center(
                              child: QrImageView(
                                data: payment['qr_payload'] as String,
                                size: 210,
                                backgroundColor: Colors.white,
                              ),
                            ),
                            SelectableText(
                              '${payment['bank']['name']} · ${payment['bank']['account']}',
                            ),
                          ],
                          if (payment['status'] == 'pending' &&
                              session['can_cancel_payment'] == true)
                            OutlinedButton(
                              onPressed: busy
                                  ? null
                                  : () => send(
                                      'customer/payments/${payment['id']}/cancel',
                                      {},
                                    ),
                              child: const Text('Hủy yêu cầu thanh toán'),
                            ),
                        ],
                      ] else ...[
                        for (final row in pending)
                          ListTile(
                            leading: const Icon(
                              Icons.notifications_active_outlined,
                            ),
                            title: Text(row['note'] as String),
                            subtitle: const Text('Đã gửi đến nhân viên'),
                          ),
                        if (pending.isEmpty)
                          FilledButton.icon(
                            onPressed: busy || session['closed'] == true
                                ? null
                                : () => send('customer/support', {
                                    'note': 'Khách cần hỗ trợ tại bàn',
                                  }),
                            icon: const Icon(Icons.room_service),
                            label: const Text('Gọi nhân viên đến bàn'),
                          ),
                      ],
                    ],
                  ),
                ),
              ),
            );
          },
        );
  }
}
