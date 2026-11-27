import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/core/authorized_api.dart';
import 'package:mobile/features/menu/presentation/customer_order_history.dart';
import 'package:mobile/l10n/app_localizations.dart';

void main() {
  testWidgets('customer opens server order history without a table QR', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
    addTearDown(dio.close);
    final calls = <RequestOptions>[];
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (request, handler) {
          calls.add(request);
          final order = {
            'id': 'order-1',
            'branch_id': 'q1',
            'table_name': 'Bàn 1',
            'status': 'paid',
            'created_at': '2026-11-27 18:00:00',
            'total': 45000,
            'items': [
              {
                'id': 1,
                'name': 'Trà đào',
                'quantity': 1,
                'status': 'served',
                'unit_price': 45000,
                'total': 45000,
              },
            ],
          };
          handler.resolve(
            Response(
              requestOptions: request,
              data: request.path == 'customer/orders'
                  ? {
                      'data': [order],
                      'meta': {'last_page': 1},
                    }
                  : {'data': order},
            ),
          );
        },
      ),
    );
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          customerHistoryApiProvider.overrideWithValue(
            AuthorizedApi(dio, (_) async => 'token'),
          ),
        ],
        child: const MaterialApp(
          locale: Locale('vi'),
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          home: CustomerOrderHistory(),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Bàn 1'), findsOneWidget);
    await tester.tap(find.text('Bàn 1'));
    await tester.pumpAndSettle();
    expect(find.text('1 × Trà đào'), findsOneWidget);
    expect(calls.map((r) => r.path), [
      'customer/orders',
      'customer/orders/order-1',
    ]);
    expect(
      calls.every((r) => !r.headers.containsKey('X-Table-Session')),
      isTrue,
    );
    expect(tester.takeException(), isNull);
  });
}
