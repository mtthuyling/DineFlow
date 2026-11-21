import 'dart:async';

import 'support/test_preferences.dart';

import 'package:mobile/features/menu/data/tracked_orders.dart';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:mobile/features/auth/data/session.dart';
import 'package:mobile/features/auth/domain/account.dart';
import 'package:mobile/app.dart';
import 'package:mobile/core/authorized_api.dart';
import 'package:mobile/core/network.dart';

class _Guest extends Fake implements User {
  @override
  String get uid => 'guest-fixture';
  @override
  bool get emailVerified => true;
  @override
  String get email => 'guest@example.test';
  @override
  Future<String?> getIdToken([bool forceRefresh = false]) async =>
      'guest-fixture';
}

void main() {
  testWidgets(
    'guest selects dish options and tracks the confirmed order on a small screen',
    (tester) async {
      tester.view.physicalSize = const Size(360, 640);
      tester.view.devicePixelRatio = 1;
      tester.platformDispatcher.localesTestValue = const [Locale('en')];
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      addTearDown(tester.platformDispatcher.clearLocalesTestValue);
      final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
      addTearDown(dio.close);
      final requests = <RequestOptions>[];
      final code =
          'qr1.01K9AAAAAAAAAAAAAAAAAAAAAA.${List.filled(64, 'a').join()}';
      const dish = {
        'id': 'tea',
        'name': 'Peach tea',
        'price': 45000,
        'description': 'Fresh tea',
      };
      const order = {
        'id': 'test-order',
        'status': 'preparing',
        'table_name': 'Table 1',
        'total': 54000,
        'items': [
          {'id': 1, 'name': 'Peach tea', 'quantity': 1, 'status': 'preparing'},
        ],
      };
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (request, handler) {
            requests.add(request);
            final data = switch (request.path) {
              'restaurant' => {'name': 'DineFlow', 'logo_url': null},
              'customer/join' => {
                'status': 'approved',
                'id': 7,
                'table_name': 'Table 1',
                'code': 'pa1.member',
              },
              'customer/session' => {
                'orders': [order],
                'table_name': 'Table 1',
                'unpaid_total': 54000,
                'total': 54000,
                'service_requests': [],
                'closed': false,
              },
              'branches' => [
                {'id': 'b-q1', 'name': 'Branch 1'},
              ],
              'menu-items' => [dish],
              'table-session' => {'branch_id': 'b-q1', 'table_name': 'Table 1'},
              'menu-categories' => [
                {'id': 'drinks', 'name': 'Drinks'},
              ],
              'menu-items/tea' => {
                ...dish,
                'sizes': [
                  {'id': 2, 'name': 'Large', 'price': 5000},
                ],
                'toppings': [
                  {'id': 3, 'name': 'Pearl', 'price': 4000},
                ],
                'ingredients': [],
              },
              'order-quotes' => {
                'branch_id': 'b-q1',
                'table_name': 'Table 1',
                'total': 54000,
                'quote_version': 'test-quote',
              },
              'orders' || 'orders/test-order' => order,
              _ => throw StateError('Unexpected request path'),
            };
            handler.resolve(
              Response(
                requestOptions: request,
                data: {
                  'data': data,
                  'meta': {'last_page': 1},
                },
              ),
            );
          },
        ),
      );
      final identity = StreamController<User?>();
      addTearDown(identity.close);
      identity.add(null);
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            trackingStorageProvider.overrideWithValue(TestPreferences()),
            identityProvider.overrideWith((ref) => identity.stream),
            accountProvider.overrideWith(
              (ref) async => Account(primaryRole: null, branchIds: []),
            ),
            apiProvider.overrideWithValue(dio),
            offlineProvider.overrideWith((ref) => Stream.value(false)),
          ],
          child: const DineFlowApp(),
        ),
      );
      await tester.pumpAndSettle();
      final container = ProviderScope.containerOf(
        tester.element(find.byType(DineFlowApp)),
      );
      final router = container.read(routerProvider);
      router.go('/table?branch=b-q1&session=$code');
      await tester.pumpAndSettle();
      expect(router.routeInformationProvider.value.uri.path, '/table');
      expect(
        router.routeInformationProvider.value.uri.query,
        contains('session='),
      );
      expect(find.text('Sign in to join your table'), findsOneWidget);
      expect(find.text('Browse the menu as a guest'), findsNothing);
      identity.add(_Guest());
      await tester.pumpAndSettle();
      expect(
        router.routeInformationProvider.value.uri.queryParameters['session'],
        code,
      );
      expect(find.text('Branch 1 · Table 1'), findsOneWidget);
      await tester.ensureVisible(find.text('Add'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Add'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Large'), findsOneWidget);
      await tester.tap(find.widgetWithText(FilterChip, 'Pearl · +4,000 ₫'));
      await tester.pumpAndSettle();
      final add = find.text('Add dish · 54,000 ₫');
      await tester.ensureVisible(add);
      await tester.tap(add);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Selected dishes · 1'));
      await tester.pumpAndSettle();
      expect(find.text('Table session code'), findsNothing);
      await tester.tap(find.text('Check dishes and prices'));
      await tester.pumpAndSettle();
      final quote = requests.singleWhere(
        (request) => request.path == 'order-quotes',
      );
      expect(quote.headers['X-Table-Session'], 'pa1.member');
      expect(quote.headers['Authorization'], 'Bearer guest-fixture');
      expect((quote.data as Json)['items'], [
        {
          'menu_item_id': 'tea',
          'quantity': 1,
          'size_id': 2,
          'topping_ids': [3],
        },
      ]);
      await tester.tap(find.text('Confirm order'));
      await tester.pumpAndSettle();
      expect(find.text('Order received'), findsOneWidget);
      await tester.tap(find.byTooltip('Track order').last);
      await tester.pumpAndSettle();
      expect(find.text('Cooking'), findsWidgets);
      expect(requests.last.path, 'orders/test-order');
      expect(tester.takeException(), isNull);
    },
  );
}
