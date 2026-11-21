import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../auth/data/session.dart';
import 'cart.dart';

final trackingStorageProvider = Provider<SharedPreferencesAsync>(
  (ref) => SharedPreferencesAsync(),
);

final trackedOrdersProvider =
    AsyncNotifierProvider<TrackedOrders, List<OrderTracking>>(
      TrackedOrders.new,
    );

class TrackedOrders extends AsyncNotifier<List<OrderTracking>> {
  Future<void> _pendingWrite = Future.value();
  String get _key =>
      'dineflow_tracking_${ref.read(identityProvider).asData?.value?.uid ?? 'guest'}';

  @override
  Future<List<OrderTracking>> build() async {
    ref.watch(
      identityProvider.select((identity) => identity.asData?.value?.uid),
    );
    try {
      final saved = await ref.read(trackingStorageProvider).getString(_key);
      if (saved == null) return [];
      return (jsonDecode(saved) as List)
          .map(
            (row) => OrderTracking(
              branch: row['branch'] as String,
              id: row['id'] as String,
              code: row['code'] as String,
            ),
          )
          .where(
            (tracking) =>
                tracking.branch.isNotEmpty &&
                tracking.id.isNotEmpty &&
                tracking.code.isNotEmpty,
          )
          .toList();
    } catch (_) {
      // Chặn storage không được làm gián đoạn luồng đặt món.
      return [];
    }
  }

  Future<void> remember(OrderTracking tracking) async {
    final key = _key;
    await future;
    if (!ref.mounted || key != _key) return;
    final orders = [
      tracking,
      ...?state.asData?.value.where(
        (order) => order.id != tracking.id || order.branch != tracking.branch,
      ),
    ];
    state = AsyncData(orders);
    SharedPreferencesAsync storage;
    try {
      storage = ref.read(trackingStorageProvider);
    } catch (_) {
      return;
    }
    _pendingWrite = _pendingWrite.then((_) async {
      try {
        await storage.setString(
          key,
          jsonEncode([
            for (final order in orders)
              {'branch': order.branch, 'id': order.id, 'code': order.code},
          ]),
        );
      } catch (_) {
        // Capability theo dõi chỉ lưu trên máy, không ghi vào log hoặc analytics.
      }
    });
    await _pendingWrite;
  }
}
