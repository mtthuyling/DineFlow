import 'dart:async';

import 'package:dio/dio.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/app.dart';
import 'package:mobile/core/network.dart';
import 'package:mobile/features/auth/data/active_role.dart';
import 'package:mobile/features/auth/data/session.dart';
import 'package:mobile/features/auth/domain/account.dart';

class _Cook extends Fake implements User {
  @override
  String get uid => 'cook-same-session';
  @override
  String get email => 'cook@example.test';
  @override
  bool get emailVerified => true;
  @override
  Future<String?> getIdToken([bool forceRefresh = false]) async =>
      'same-cook-token';
}

void main() {
  testWidgets(
    'support grant and revoke update mounted workspaces without signing out',
    (tester) async {
      final dispatcher = tester.binding.platformDispatcher;
      dispatcher.localesTestValue = const [Locale('en')];
      addTearDown(dispatcher.clearLocalesTestValue);
      final identity = StreamController<User?>();
      addTearDown(identity.close);
      final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
      addTearDown(dio.close);
      var granted = false;
      var failPoll = false;
      var profileReads = 0;
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (request, handler) {
            if (request.path == 'auth/me') {
              profileReads++;
              if (failPoll) {
                handler.reject(
                  DioException(
                    requestOptions: request,
                    type: DioExceptionType.connectionError,
                  ),
                );
                return;
              }
            }
            final data = switch (request.path) {
              'auth/me' => {
                'role': 'kitchen',
                'roles': ['kitchen', if (granted) 'staff'],
                'status': 'active',
                'branch_ids': ['q1'],
                'role_branch_ids': {
                  'kitchen': ['q1'],
                  if (granted) 'staff': ['q1'],
                },
              },
              'branches' => [
                {'id': 'q1', 'name': 'Branch 1'},
              ],
              _ when request.path.endsWith('service-desk') => {
                'payments': [],
                'participants': [],
                'support': [],
              },
              _ => <Map<String, dynamic>>[],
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
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            identityProvider.overrideWith((ref) => identity.stream),
            apiProvider.overrideWithValue(dio),
            offlineProvider.overrideWith((ref) => Stream.value(false)),
          ],
          child: const DineFlowApp(),
        ),
      );
      identity.add(_Cook());
      await tester.pumpAndSettle();
      final container = ProviderScope.containerOf(
        tester.element(find.byType(DineFlowApp)),
      );
      expect(container.read(activeRoleProvider), AccountRole.kitchen);
      final states = <AsyncValue<Account?>>[];
      final subscription = container.listen(
        accountProvider,
        (_, next) => states.add(next),
      );
      addTearDown(subscription.close);
      await tester.pump(const Duration(seconds: 15));
      await tester.pumpAndSettle();
      expect(profileReads, 2);
      expect(
        states,
        isEmpty,
      ); // An unchanged profile does not flash a loading screen.
      failPoll = true;
      await tester.pump(const Duration(seconds: 15));
      await tester.pumpAndSettle();
      expect(container.read(activeRoleProvider), AccountRole.kitchen);
      expect(
        states,
        isEmpty,
      ); // A network interruption does not discard a valid session.
      failPoll = false;
      granted = true;
      await tester.pump(const Duration(seconds: 15));
      await tester.pumpAndSettle();
      expect(
        container.read(accountProvider).requireValue!.roles,
        contains(AccountRole.staff),
      );
      expect(find.widgetWithText(ListTile, 'Waitstaff'), findsOneWidget);
      await tester.tap(find.widgetWithText(ListTile, 'Waitstaff'));
      await tester.pumpAndSettle();
      expect(container.read(activeRoleProvider), AccountRole.staff);
      granted = false;
      await tester.pump(const Duration(seconds: 15));
      await tester.pumpAndSettle();
      expect(container.read(activeRoleProvider), AccountRole.kitchen);
      expect(container.read(accountProvider).requireValue!.roles, [
        AccountRole.kitchen,
      ]);
      expect(
        container.read(identityProvider).requireValue?.uid,
        'cook-same-session',
      );
      expect(find.text('Waitstaff'), findsNothing);
      granted = true;
      await tester.pump(const Duration(seconds: 15));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(ListTile, 'Waitstaff'));
      await tester.pumpAndSettle();
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
      granted = false;
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pumpAndSettle();
      expect(container.read(activeRoleProvider), AccountRole.kitchen);
      expect(
        container.read(identityProvider).requireValue?.uid,
        'cook-same-session',
      );
      identity.add(null);
      await tester.pumpAndSettle();
      final readsAfterSignOut = profileReads;
      await tester.pump(const Duration(seconds: 30));
      await tester.pumpAndSettle();
      expect(profileReads, readsAfterSignOut);
      expect(tester.takeException(), isNull);
    },
  );
}
