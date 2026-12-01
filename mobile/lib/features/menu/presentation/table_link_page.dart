import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/authorized_api.dart';
import '../../../core/dine_widgets.dart';
import '../../auth/data/session.dart';
import '../../auth/presentation/session_page.dart';
import '../../auth/presentation/sign_in_page.dart';
import '../data/cart.dart';
import '../data/table_entry.dart';
import 'menu_page.dart';

typedef _JoinTarget = ({String branch, String code});
final _joinProvider = FutureProvider.autoDispose.family<Json, _JoinTarget>((
  ref,
  target,
) async {
  final cancel = CancelToken();
  ref.onDispose(cancel.cancel);
  final result = await ref
      .watch(tableOrderApiProvider)
      .sessionRequest(
        'POST',
        'customer/join',
        '',
        data: {'branch_id': target.branch, 'code': target.code},
        cancel: cancel,
      );
  if (result['status'] == 'pending') {
    final timer = Timer(const Duration(seconds: 6), ref.invalidateSelf);
    ref.onDispose(timer.cancel);
  }
  return result;
});

class TableLinkPage extends ConsumerWidget {
  const TableLinkPage({super.key, required this.entry});
  final TableEntry? entry;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final target = entry;
    final identity = ref.watch(identityProvider);
    Widget panel(Widget child) => Scaffold(
      appBar: AppBar(title: const DineBrand(title: 'DineFlow')),
      body: Center(
        child: Padding(padding: const EdgeInsets.all(24), child: child),
      ),
    );
    if (target == null) {
      return panel(
        TextButton(
          onPressed: () => context.go('/menu'),
          child: const Text('Mã bàn không hợp lệ · Xem thực đơn'),
        ),
      );
    }
    if (identity.isLoading) return panel(const CircularProgressIndicator());
    if (identity.hasError) {
      return panel(
        requestFailed(
          context,
          identity.error!,
          () => ref.invalidate(identityProvider),
        ),
      );
    }
    final user = identity.asData?.value;
    // Keep the signed locator in the route through login and browser refresh. The participant credential stays in memory.
    if (user == null) return const SignInPage(atTable: true);
    if (!user.emailVerified) return const SessionPage();
    final source = _joinProvider((branch: target.branch, code: target.code));
    return ref
        .watch(source)
        .when(
          loading: () => panel(const CircularProgressIndicator()),
          error: (error, _) => panel(
            error is DioException && error.response?.statusCode == 409
                ? TextButton(
                    onPressed: () => ref.invalidate(source),
                    child: const Text(
                      'Bàn chưa mở. Nhờ nhân viên mở bàn rồi thử lại.',
                    ),
                  )
                : requestFailed(context, error, () => ref.invalidate(source)),
          ),
          data: (row) {
            if (row['status'] != 'approved') {
              return panel(
                Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.room_service_outlined, size: 48),
                    Text(
                      row['table_name'] as String,
                      style: Theme.of(context).textTheme.headlineMedium,
                    ),
                    const Text(
                      'Nhân viên đang xác nhận bạn có mặt tại bàn.',
                      textAlign: TextAlign.center,
                    ),
                  ],
                ),
              );
            }
            final code = row['code'] as String;
            final current = ref.watch(tableEntryProvider);
            if (current?.code != code) {
              WidgetsBinding.instance.addPostFrameCallback((_) {
                if (context.mounted &&
                    ref.read(identityProvider).asData?.value?.uid == user.uid) {
                  ref
                      .read(tableEntryProvider.notifier)
                      .select(
                        TableEntry(
                          branch: target.branch,
                          code: code,
                          participantId: row['id'] as int?,
                        ),
                      );
                }
              });
              return panel(const CircularProgressIndicator());
            }
            return MenuPage(
              view: GoRouterState.of(context).uri.queryParameters['view'],
            );
          },
        );
  }
}
