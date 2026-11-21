import 'package:flutter/widgets.dart';
import 'package:mobile/features/tables/presentation/print_table_qr_web.dart';
import 'package:web/web.dart' as web;

// Build this fixture separately from the DineFlow app and run chrome_smoke.mjs.
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await renderTableQr(
    web.document,
    'Bàn 03 <sân vườn>',
    Uri.parse(
      'https://example.test/#/table?branch=q1&session=tqr1.01J00000000000000000000000.0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    ),
  );
}
