import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/core/app_theme.dart';
import 'package:mobile/core/authorized_api.dart';
import 'package:mobile/features/menu/data/cart.dart';
import 'package:mobile/features/menu/presentation/order_tracking_sheet.dart';
import 'package:mobile/l10n/app_localizations.dart';

void main() {
  testWidgets(
    'customer queue shows backend position and polls through ready state',
    (tester) async {
      tester.view.physicalSize = const Size(360, 640);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
      addTearDown(dio.close);
      var ready = false;
      var requests = 0;
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (request, handler) {
            requests++;
            expect(request.path, 'orders/order-id');
            expect(request.headers['X-Table-Session'], 'test-session');
            handler.resolve(
              Response(
                requestOptions: request,
                data: {
                  'data': {
                    'id': 'order-id',
                    'status': ready ? 'item_completed' : 'preparing',
                    'table_name': 'Table 1',
                    'total': 45000,
                    'items': [],
                    'queue': {
                      'label': '007',
                      'business_day': '2026-11-20',
                      'orders_ahead': ready ? null : 2,
                      'estimated_wait_minutes': ready ? 0 : 12,
                      'near_turn': !ready,
                      'ready': ready,
                      'updated_at': '2026-11-20T10:00:00Z',
                    },
                  },
                },
              ),
            );
          },
        ),
      );
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            tableOrderApiProvider.overrideWithValue(
              TableOrderApi(AuthorizedApi(dio, (_) async => 'fixture')),
            ),
          ],
          child: MaterialApp(
            locale: const Locale('en'),
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            theme: dineFlowTheme(Brightness.light),
            home: Scaffold(
              body: Builder(
                builder: (context) => TextButton(
                  onPressed: () => showOrderTracking(
                    context,
                    const OrderTracking(
                      branch: 'b-q1',
                      id: 'order-id',
                      code: 'test-session',
                    ),
                  ),
                  child: const Text('Open tracking'),
                ),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('Open tracking'));
      await tester.pumpAndSettle();
      expect(find.text('007'), findsOneWidget);
      expect(find.text('2 orders ahead'), findsOneWidget);
      expect(find.text('About 12 min until ready'), findsOneWidget);
      expect(
        find.text('Your order is nearing the front of the queue.'),
        findsOneWidget,
      );
      expect(find.textContaining('17:00'), findsOneWidget);
      ready = true;
      await tester.pump(const Duration(seconds: 10));
      await tester.pumpAndSettle();
      expect(find.text('Your order is ready.'), findsOneWidget);
      expect(find.text('2 orders ahead'), findsNothing);
      expect(requests, 2);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pumpAndSettle();
    },
  );
}
