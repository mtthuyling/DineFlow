import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/authorized_api.dart';

final deskProvider = FutureProvider.autoDispose.family<Json, String>((
  ref,
  branch,
) async {
  final cancel = CancelToken();
  ref.onDispose(cancel.cancel);
  final result = await ref
      .watch(authorizedApiProvider)
      .request(
        'GET',
        'branches/${pathId(branch)}/service-desk',
        cancel: cancel,
      );
  if (ref.mounted) {
    final timer = Timer(const Duration(seconds: 8), ref.invalidateSelf);
    ref.onDispose(timer.cancel);
  }
  return result['data'] as Json;
});
