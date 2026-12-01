import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/authorized_api.dart';
import 'cart.dart';
import 'table_entry.dart';

final customerSessionProvider = FutureProvider.autoDispose<Json?>((ref) async {
  final entry = ref.watch(tableEntryProvider);
  if (entry == null) return null;
  final cancel = CancelToken();
  ref.onDispose(cancel.cancel);
  final session = await ref
      .watch(tableOrderApiProvider)
      .sessionRequest('GET', 'customer/session', entry.code, cancel: cancel);
  if (ref.mounted && session['closed'] != true) {
    final timer = Timer(const Duration(seconds: 8), ref.invalidateSelf);
    ref.onDispose(timer.cancel);
  }
  return session;
});
