import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/app.dart';
import 'package:mobile/features/menu/data/restaurant_profile.dart';
import 'package:mobile/core/network.dart';
import 'package:mobile/features/menu/data/table_entry.dart';
import 'package:mobile/features/menu/data/customer_session.dart';
import 'package:mobile/features/menu/data/menu_api.dart';
import 'package:dio/dio.dart';

void main() {
  for (final width in [360, 390, 430, 768, 1024, 1440]) {
    testWidgets('customer queue and pending invoice navigate at $width px', (
      tester,
    ) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = Size(
        width.toDouble(),
        width < 500 ? 780 : 900,
      );
      tester.platformDispatcher.textScaleFactorTestValue = width == 430
          ? 1.4
          : 1;
      addTearDown(tester.view.resetDevicePixelRatio);
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      final api = Dio();
      addTearDown(api.close);
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            apiProvider.overrideWithValue(api),
            restaurantProfileProvider.overrideWith(
              (ref) async => {'name': 'DineFlow', 'logo_url': null},
            ),
            offlineProvider.overrideWith((ref) => Stream.value(false)),
            branchesProvider.overrideWith(
              (ref) async => [(id: 'q1', name: 'Quận 1')],
            ),
            tableEntryDetailsProvider.overrideWith(
              (ref, entry) async => 'Bàn 08',
            ),
            categoriesProvider.overrideWith((ref, id) async => []),
            menuProvider.overrideWith(
              (ref, key) async => (
                items: <MenuItem>[],
                lastPage: 1,
                visuals: <String, MenuVisual>{},
              ),
            ),
            customerSessionProvider.overrideWith(
              (ref) async => {
                'table_name': 'Bàn 08',
                'orders': [
                  {
                    'id': 'order-08',
                    'table_name': 'Bàn 08',
                    'status': 'preparing',
                    'items': [
                      {
                        'id': 1,
                        'name': 'Trà đào',
                        'quantity': 2,
                        'unit_price': 22500,
                        'total': 45000,
                        'status': 'preparing',
                      },
                    ],
                    'total': 45000,
                    'queue': {
                      'label': '008',
                      'orders_ahead': 2,
                      'estimated_wait_minutes': 9,
                      'near_turn': true,
                      'updated_at': '2026-11-20T10:00:00Z',
                    },
                  },
                ],
                'payment': {
                  'id': 'payment',
                  'reference': 'DFABC',
                  'amount': 45000,
                  'method': 'bank',
                  'status': 'pending',
                  'is_demo': true,
                  'bank': {'name': 'DINEFLOW DEMO', 'account': '0000000000'},
                  'qr_payload': 'TEST-ONLY',
                },
                'unpaid_total': 45000,
                'total': 45000,
                'service_requests': [],
                'closed': false,
              },
            ),
          ],
          child: const DineFlowApp(),
        ),
      );
      await tester.pumpAndSettle();
      final scope = ProviderScope.containerOf(
        tester.element(find.byType(DineFlowApp)),
      );
      scope
          .read(tableEntryProvider.notifier)
          .select(const TableEntry(branch: 'q1', code: 'pa1.fixture'));
      scope.read(routerProvider).go('/menu?view=orders');
      await tester.pumpAndSettle();
      expect(find.text('Phiếu bếp #008'), findsOneWidget);
      expect(find.text('Ước tính 9 phút'), findsOneWidget);
      await tester.tap(find.byIcon(Icons.account_balance_wallet_outlined));
      await tester.pumpAndSettle();
      expect(find.text('Đang chờ nhân viên xác nhận'), findsOneWidget);
      final invoice = find.text('Chi tiết hóa đơn');
      await tester.ensureVisible(invoice);
      await tester.tap(invoice);
      await tester.pumpAndSettle();
      expect(find.text('Trà đào'), findsOneWidget);
      await tester.tap(invoice);
      await tester.pumpAndSettle();
      expect(find.textContaining('Không chuyển tiền thật'), findsOneWidget);
      expect(find.byType(NavigationBar), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }
}
