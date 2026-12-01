import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../core/authorized_api.dart';
import '../../../core/dine_widgets.dart';
import '../../../core/network.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/session.dart';
import '../../operations/data/order_models.dart';

final customerHistoryApiProvider = Provider<AuthorizedApi>((ref) {
  final user = ref.watch(identityProvider).asData?.value;
  return AuthorizedApi(
    ref.watch(apiProvider)!,
    (refresh) async => user?.getIdToken(refresh),
    isCurrent: () =>
        ref.mounted &&
        ref.read(identityProvider).asData?.value?.uid == user?.uid,
  );
});
final customerHistoryProvider = FutureProvider.autoDispose
    .family<ApiPage<Json>, int>((ref, page) async {
      final cancel = CancelToken();
      ref.onDispose(cancel.cancel);
      return readPage(
        await ref
            .watch(customerHistoryApiProvider)
            .request(
              'GET',
              'customer/orders',
              query: {'page': page},
              cancel: cancel,
            ),
      );
    });
final customerHistoryDetailProvider = FutureProvider.autoDispose
    .family<OperationalOrder, String>((ref, id) async {
      final cancel = CancelToken();
      ref.onDispose(cancel.cancel);
      final data = await ref
          .watch(customerHistoryApiProvider)
          .request('GET', 'customer/orders/${pathId(id)}', cancel: cancel);
      return OperationalOrder.fromJson(data['data'] as Json);
    });

class CustomerOrderHistory extends ConsumerStatefulWidget {
  const CustomerOrderHistory({super.key});
  @override
  ConsumerState<CustomerOrderHistory> createState() =>
      _CustomerOrderHistoryState();
}

class _CustomerOrderHistoryState extends ConsumerState<CustomerOrderHistory> {
  int _page = 1;
  @override
  Widget build(BuildContext context) {
    final en = Localizations.localeOf(context).languageCode == 'en';
    final source = customerHistoryProvider(_page);
    final s = AppLocalizations.of(context);
    return Scaffold(
      appBar: AppBar(
        title: Text(en ? 'My order history' : 'Lịch sử đơn của tôi'),
      ),
      body: ref
          .watch(source)
          .when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (error, _) =>
                requestFailed(context, error, () => ref.invalidate(source)),
            data: (data) => RefreshIndicator(
              onRefresh: () async {
                ref.invalidate(source);
                await ref.read(source.future);
              },
              child: ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.all(16),
                children: [
                  if (data.rows.isEmpty)
                    Padding(
                      padding: const EdgeInsets.all(32),
                      child: Text(
                        en
                            ? 'Your orders will appear here after you place them.'
                            : 'Các đơn bạn đã đặt sẽ xuất hiện tại đây.',
                      ),
                    ),
                  for (final row in data.rows)
                    Card(
                      child: ListTile(
                        leading: const Icon(Icons.receipt_long),
                        title: Text(row['table_name'] as String, maxLines: 1, overflow: TextOverflow.ellipsis),
                        subtitle: Text(
                          '${orderStatusLabel(s, row['status'] as String)}\n${DateFormat('dd/MM/yyyy HH:mm').format(DateTime.parse(row['created_at'] as String).toLocal())}',
                        ),
                        isThreeLine: true,
                        trailing: Text(money(context, row['total'] as int)),
                        onTap: () => showModalBottomSheet<void>(
                          context: context,
                          isScrollControlled: true,
                          useSafeArea: true,
                          showDragHandle: true,
                          builder: (_) =>
                              _HistoryDetail(id: row['id'] as String),
                        ),
                      ),
                    ),
                  PageControls(
                    page: _page,
                    lastPage: data.lastPage,
                    change: (page) => setState(() => _page = page),
                  ),
                ],
              ),
            ),
          ),
    );
  }
}

class _HistoryDetail extends ConsumerWidget {
  const _HistoryDetail({required this.id});
  final String id;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppLocalizations.of(context);
    final source = customerHistoryDetailProvider(id);
    return SizedBox(
      height: MediaQuery.sizeOf(context).height * .75,
      child: ref
          .watch(source)
          .when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (error, _) =>
                requestFailed(context, error, () => ref.invalidate(source)),
            data: (order) => ListView(
              padding: const EdgeInsets.all(24),
              children: [
                Text(
                  order.table,
                  style: Theme.of(context).textTheme.headlineSmall,
                ),
                SelectableText('#${order.id}'),
                Text(orderStatusLabel(s, order.status)),
                const Divider(),
                for (final item in order.items)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text('${item.quantity} × ${item.name}'),
                    subtitle: Text(item.description(s)),
                    trailing: Text(money(context, item.total ?? 0)),
                  ),
                const Divider(),
                Text(
                  money(context, order.total ?? 0),
                  style: Theme.of(context).textTheme.headlineSmall,
                ),
              ],
            ),
          ),
    );
  }
}
