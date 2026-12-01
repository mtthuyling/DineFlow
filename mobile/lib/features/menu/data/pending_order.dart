import 'dart:math';

import 'package:shared_preferences/shared_preferences.dart';

/// A quote digest includes the server-side session and the exact priced items.
class PendingOrder {
  PendingOrder(this.storage, String uid, String quote)
    : storageKey = 'dineflow_pending_order_${uid.length}_${uid}_$quote';

  final SharedPreferencesAsync storage;
  final String storageKey;

  Future<({String key, bool retry})> acquire() async {
    final existing = await storage.getString(storageKey);
    if (existing != null && RegExp(r'^[a-f0-9]{32}$').hasMatch(existing)) {
      return (key: existing, retry: true);
    }
    final key = newKey();
    await storage.setString(storageKey, key);
    return (key: key, retry: false);
  }

  Future<void> finish(String key) async {
    if (await storage.getString(storageKey) == key) {
      await storage.remove(storageKey);
    }
  }

  static String newKey() {
    final random = Random.secure();
    return List.generate(
      16,
      (_) => random.nextInt(256).toRadixString(16).padLeft(2, '0'),
    ).join();
  }
}
