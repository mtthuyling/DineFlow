import 'support/test_preferences.dart';

import 'package:mobile/features/menu/data/tracked_orders.dart';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/core/network.dart';
import 'package:mobile/core/authorized_api.dart';
import 'package:mobile/features/menu/data/cart.dart';
import 'package:mobile/features/menu/presentation/order_quote_dialog.dart';
import 'package:mobile/l10n/app_localizations.dart';

void main() {
  testWidgets('a retry sends the same order key and payload', (tester) async {
    // Tránh lỗi shader InkSparkle trong môi trường kiểm thử.
    debugDefaultTargetPlatformOverride = TargetPlatform.windows;

    try {
      // Tạo API giả lập để kiểm thử mà không cần backend thật.
      final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
      addTearDown(dio.close);

      // Lưu các lần gửi yêu cầu đặt món.
      final attempts = <RequestOptions>[];

      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (request, handler) {
            // API báo giá món ăn.
            if (request.path == 'order-quotes') {
              handler.resolve(
                Response(
                  requestOptions: request,
                  data: {
                    'data': {
                      'branch_id': 'demo-q1',
                      'table_name': 'Test table',
                      'total': 45000,
                      'quote_version': 'test-quote',
                    },
                  },
                ),
              );
              return;
            }

            attempts.add(request);

            // Lần gửi đơn đầu tiên: giả lập mất kết nối.
            if (attempts.length == 1) {
              handler.reject(
                DioException(
                  requestOptions: request,
                  type: DioExceptionType.receiveTimeout,
                ),
              );
              return;
            }

            // Lần gửi lại: server xác nhận đơn hàng.
            handler.resolve(
              Response(
                requestOptions: request,
                statusCode: 200,
                data: {
                  'data': {'id': 'test-order-id'},
                },
              ),
            );
          },
        ),
      );

      // Khởi tạo giao diện đặt món để kiểm thử.
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            trackingStorageProvider.overrideWithValue(TestPreferences()),
            tableOrderApiProvider.overrideWithValue(
              TableOrderApi(AuthorizedApi(dio, (_) async => 'fixture')),
            ),
            offlineProvider.overrideWith((ref) => Stream.value(false)),
          ],
          child: MaterialApp(
            locale: const Locale('en'),
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            home: const Scaffold(
              body: OrderQuoteDialog(
                branch: 'demo-q1',
                sessionCode: 'pa1.test',
                items: {
                  'tea': CartLine((
                    id: 'tea',
                    name: 'Tea',
                    description: null,
                    price: 45000,
                  ), 1),
                },
              ),
            ),
          ),
        ),
      );

      // Kiểm tra món và giá.
      await tester.tap(find.text('Check dishes and prices'));
      await tester.pumpAndSettle();

      // Xác nhận đặt món lần đầu.
      await tester.tap(find.text('Confirm order'));
      await tester.pumpAndSettle();

      // Lần đầu timeout nên chưa xác nhận thành công.
      expect(find.text('Order received'), findsNothing);

      expect(
        tester
            .widget<IconButton>(
              find.widgetWithIcon(IconButton, Icons.remove_circle_outline),
            )
            .onPressed,
        isNull,
      );

      // Gửi lại cùng đơn hàng.
      await tester.tap(find.text('Retry the same order'));
      await tester.pumpAndSettle();

      // Kiểm tra đã có đúng 2 lần gửi đơn.
      expect(attempts, hasLength(2));

      // Kiểm tra Idempotency-Key hợp lệ.
      final key = attempts.first.headers['Idempotency-Key'] as String;

      expect(key, matches(r'^[0-9a-f]{32}$'));

      // Hai lần gửi phải dùng chung một Idempotency-Key.
      expect(attempts.last.headers['Idempotency-Key'], key);

      // Payload hai lần gửi phải giống nhau.
      expect(attempts.last.data, attempts.first.data);

      // Đơn hàng cuối cùng được xác nhận thành công.
      expect(find.text('Order received'), findsOneWidget);
      expect(find.text('test-order-id'), findsOneWidget);
    } finally {
      // Khôi phục cấu hình sau khi kiểm thử.
      debugDefaultTargetPlatformOverride = null;
    }
  });
}
