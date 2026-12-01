import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../auth/data/active_role.dart';
import '../../auth/data/session.dart';
import 'cart.dart';

class TableEntry {
  const TableEntry({
    required this.branch,
    required this.code,
    this.workspaceIssued = false,
    this.participantId,
  });
  final String branch;
  final String code;
  final bool workspaceIssued;
  final int? participantId;

  static TableEntry? parse(Uri uri) {
    final branch = uri.queryParameters['branch'];
    final code = uri.queryParameters['session'];
    if (branch == null ||
        branch.isEmpty ||
        branch.length > 50 ||
        code == null ||
        !RegExp(r'^(?:tqr1|qr1)\.[0-7][0-9A-HJKMNP-TV-Z]{25}\.[a-f0-9]{64}$')
            .hasMatch(code)) {
      return null;
    }
    return TableEntry(branch: branch, code: code);
  }

  Uri? shareLink() {
    if (code.startsWith('pa1.')) return null;
    const configured = String.fromEnvironment('DINEFLOW_ORDER_WEB_URL');
    final base = configured.isNotEmpty
        ? Uri.tryParse(configured)
        : kIsWeb
        ? Uri.base
        : null;
    if (base == null ||
        base.host.isEmpty ||
        base.userInfo.isNotEmpty ||
        (base.scheme != 'https' &&
            !(kIsWeb &&
                base.scheme == 'http' &&
                const {'localhost', '127.0.0.1'}.contains(base.host)))) {
      return null;
    }
    return Uri(
      scheme: base.scheme,
      host: base.host,
      port: base.hasPort ? base.port : null,
      path: base.path.isEmpty ? '/' : base.path,
      fragment: Uri(
        path: '/table',
        queryParameters: {'branch': branch, 'session': code},
      ).toString(),
    );
  }
}

final tableEntryProvider = NotifierProvider<ActiveTable, TableEntry?>(
  ActiveTable.new,
);

class ActiveTable extends Notifier<TableEntry?> {
  @override
  TableEntry? build() {
    ref.watch(identityProvider.select((state) => state.asData?.value?.uid));
    ref.listen(activeRoleProvider, (previous, role) {
      // QR do khách quét độc lập với đăng nhập. QR mở từ workspace chỉ dùng trong vai trò đó.
      if (previous != role && state?.workspaceIssued == true) {
        state = null;
      }
    });
    return null;
  }

  void select(TableEntry? entry) => state = entry;
}

final tableEntryDetailsProvider = FutureProvider.autoDispose
    .family<String, TableEntry>((ref, entry) async {
      final cancel = CancelToken();
      ref.onDispose(cancel.cancel);
      final table = await ref
          .watch(tableOrderApiProvider)
          .table(entry.branch, entry.code, cancel);
      if (table['branch_id'] != entry.branch) {
        throw const FormatException('Table branch mismatch');
      }
      return table['table_name'] as String;
    });
