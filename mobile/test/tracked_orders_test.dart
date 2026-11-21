import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/features/auth/data/session.dart';
import 'package:mobile/features/menu/data/cart.dart';
import 'package:mobile/features/menu/data/tracked_orders.dart';

import 'support/test_preferences.dart';

import 'package:mobile/features/menu/data/cart_draft.dart';
import 'package:mobile/features/menu/data/pending_order.dart';

class _Identity extends Fake implements User {
  @override
  String get uid => 'review-user';
}

void main() {
  test('cart drafts restore notes and options only for the same restaurant, UID and participant', () async {
    final storage = TestPreferences();
    final key = CartDrafts.key('restaurant-a', 'uid-a', 3);
    const line = CartLine(
      (id: 'tea', name: 'Trà', description: null, price: 15000),
      2,
      size: (id: 4, name: 'L', price: 5000),
      removed: [(id: 8, name: 'Đá', price: 0)],
      note: 'Ít ngọt',
    );
    await CartDrafts(storage).save(key, [line]);
    final restored = CartDrafts(storage);
    expect((await restored.read(key)).values.single.toJson(), line.toJson());
    for (final other in [
      CartDrafts.key('restaurant-b', 'uid-a', 3),
      CartDrafts.key('restaurant-a', 'uid-b', 3),
      CartDrafts.key('restaurant-a', 'uid-a', 4),
    ]) {
      expect(await restored.read(other), isEmpty);
    }
    await restored.save(key, []);
    expect(await restored.read(key), isEmpty);
  });

  test(
    'checkout restores an uncertain request after restart and separates diners',
    () async {
      final store = TestPreferences();
      final first = await PendingOrder(store, 'alice', 'quote1').acquire();
      final restored = PendingOrder(store, 'alice', 'quote1');
      expect(await restored.acquire(), (key: first.key, retry: true));
      expect(
        (await PendingOrder(store, 'bob', 'quote1').acquire()).key,
        isNot(first.key),
      );
      expect(
        (await PendingOrder(store, 'alice', 'quote2').acquire()).key,
        isNot(first.key),
      );
      await restored.finish(first.key);
      expect((await restored.acquire()).key, isNot(first.key));
    },
  );
  test(
    'tracked receipts survive restart and stay scoped to the current identity',
    () async {
      final storage = TestPreferences();
      ProviderContainer app({User? user}) => ProviderContainer(
        overrides: [
          identityProvider.overrideWith((ref) => Stream.value(user)),
          trackingStorageProvider.overrideWithValue(storage),
        ],
      );
      var container = app();
      container.listen(identityProvider, (_, _) {});
      await container.read(identityProvider.future);
      await container.read(trackedOrdersProvider.future);
      const first = OrderTracking(
        branch: 'b-q1',
        id: 'first',
        code: 'test-session',
      );
      const second = OrderTracking(
        branch: 'b-q1',
        id: 'second',
        code: 'test-session',
      );
      await Future.wait([
        container.read(trackedOrdersProvider.notifier).remember(first),
        container.read(trackedOrdersProvider.notifier).remember(second),
      ]);
      await container.read(trackedOrdersProvider.notifier).remember(first);
      container.dispose();
      container = app();
      container.listen(identityProvider, (_, _) {});
      await container.read(identityProvider.future);
      final restored = await container.read(trackedOrdersProvider.future);
      expect(restored.map((tracking) => tracking.id), ['first', 'second']);
      expect(restored.first.code, 'test-session');
      container.dispose();
      final anotherUser = app(user: _Identity());
      anotherUser.listen(identityProvider, (_, _) {});
      addTearDown(anotherUser.dispose);
      await anotherUser.read(identityProvider.future);
      expect(await anotherUser.read(trackedOrdersProvider.future), isEmpty);
    },
  );
}
