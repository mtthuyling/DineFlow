import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/authorized_api.dart';
import '../../../core/dine_widgets.dart';
import '../../../core/ui_errors.dart';
import '../../../l10n/app_localizations.dart';
import '../data/service_desk.dart';

class ServiceDesk extends ConsumerStatefulWidget {
  const ServiceDesk({super.key, required this.branch});
  final String branch;
  @override
  ConsumerState<ServiceDesk> createState() => _ServiceDeskState();
}

class _ServiceDeskState extends ConsumerState<ServiceDesk> {
  bool busy = false;

  Future<void> act(String method, String path, Json data) async {
    if (busy) return;
    setState(() => busy = true);
    try {
      await ref
          .read(authorizedApiProvider)
          .request(
            method,
            'branches/${pathId(widget.branch)}/$path',
            data: data,
          );
      if (mounted) ref.invalidate(deskProvider(widget.branch));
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

  Future<void> verify(Json row) async {
    final bank = row['method'] == 'bank';
    var transaction = '';
    int? amount;
    final approved = await showDialog<bool>(
      context: context,
      builder: (dialog) => StatefulBuilder(
        builder: (context, update) => AlertDialog(
          scrollable: true,
          title: Text(
            bank ? 'Đối soát chuyển khoản' : 'Xác nhận đã thu tiền mặt',
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                '${row['table_name']} · ${money(context, row['amount'] as int)}',
              ),
              SelectableText(row['reference'] as String),
              if (bank) ...[
                TextField(
                  decoration: const InputDecoration(
                    labelText: 'Mã giao dịch đã nhận',
                  ),
                  onChanged: (v) => update(() => transaction = v.trim()),
                ),
                TextField(
                  decoration: const InputDecoration(
                    labelText: 'Số tiền thực nhận (đồng)',
                  ),
                  keyboardType: TextInputType.number,
                  onChanged: (v) => update(() => amount = int.tryParse(v)),
                ),
              ],
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialog, false),
              child: const Text('Quay lại'),
            ),
            FilledButton(
              onPressed:
                  bank && (transaction.isEmpty || amount != row['amount'])
                  ? null
                  : () => Navigator.pop(dialog, true),
              child: const Text('Đã kiểm tra và nhận đủ tiền'),
            ),
          ],
        ),
      ),
    );
    if (approved == true && mounted) {
      await act('POST', 'payments/${row['id']}/confirm', {
        'verified': true,
        if (bank) 'amount': amount,
        if (bank) 'transaction_id': transaction,
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final source = deskProvider(widget.branch);
    return ref
        .watch(source)
        .when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (e, _) =>
              requestFailed(context, e, () => ref.invalidate(source)),
          data: (desk) {
            final rows = <Widget>[];
            for (final p in (desk['participants'] as List).cast<Json>()) {
              rows.add(
                ListTile(
                  leading: const Icon(Icons.person_add_alt),
                  title: Text('${p['table_name']} · ${p['name']}'),
                  subtitle: const Text('Xác nhận khách có mặt tại bàn'),
                  trailing: IconButton(
                    tooltip: 'Duyệt vào bàn',
                    icon: const Icon(Icons.check),
                    onPressed: busy
                        ? null
                        : () => act('PATCH', 'participants/${p['id']}', {
                            'status': 'approved',
                          }),
                  ),
                ),
              );
            }
            for (final r in (desk['support'] as List).cast<Json>()) {
              rows.add(
                ListTile(
                  leading: const Icon(Icons.room_service_outlined),
                  title: Text(r['table_name'] as String),
                  subtitle: Text(r['note'] as String),
                  trailing: TextButton(
                    onPressed: busy
                        ? null
                        : () => act('POST', 'support/${r['id']}/resolve', {}),
                    child: const Text('Đã hỗ trợ'),
                  ),
                ),
              );
            }
            for (final p in (desk['payments'] as List).cast<Json>()) {
              rows.add(
                Card(
                  child: ListTile(
                    leading: const Icon(Icons.payments_outlined),
                    title: Text(
                      '${p['table_name']} · ${money(context, p['amount'] as int)}',
                    ),
                    subtitle: Text(
                      p['method'] == 'bank'
                          ? 'Đối soát chuyển khoản'
                          : 'Thu tiền mặt',
                    ),
                    trailing: IconButton(
                      tooltip: 'Kiểm tra thanh toán',
                      icon: const Icon(Icons.chevron_right),
                      onPressed: busy ? null : () => verify(p),
                    ),
                  ),
                ),
              );
            }
            return RefreshIndicator(
              onRefresh: () async {
                ref.invalidate(source);
                await ref.read(source.future);
              },
              child: ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.all(16),
                children: [
                  Text(
                    'Yêu cầu tại bàn',
                    style: Theme.of(context).textTheme.headlineSmall,
                  ),
                  if (rows.isEmpty)
                    const Text('Hiện chưa có yêu cầu cần xử lý.'),
                  ...rows,
                ],
              ),
            );
          },
        );
  }
}
