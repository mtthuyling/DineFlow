import 'dart:async';

import 'package:dio/dio.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/app.dart';
import 'package:mobile/core/app_theme.dart';
import 'package:mobile/core/authorized_api.dart';
import 'package:mobile/core/network.dart';
import 'package:mobile/features/admin/data/admin_api.dart';
import 'package:mobile/features/auth/data/active_role.dart';
import 'package:mobile/features/auth/data/session.dart';
import 'package:mobile/features/auth/domain/account.dart';
import 'package:mobile/features/operations/data/operations_api.dart';

class _Identity extends Fake implements User {
  @override
  String get uid => 'mock-uid';

  @override
  String get email => 'review@example.test';

  @override
  bool get emailVerified => true;

  @override
  Future<String?> getIdToken([bool forceRefresh = false]) async =>
      'test-identity';
}

class _Credential extends Fake implements UserCredential {
  @override
  User get user => _Identity();
}

class _RegisteredGuest extends _Identity {
  _RegisteredGuest({required this.deliveryFails});

  final bool deliveryFails;
  bool verified = false;
  @override
  bool get emailVerified => verified;
  @override
  Future<void> updateDisplayName(String? displayName) async {}
  @override
  Future<void> sendEmailVerification([ActionCodeSettings? settings]) async {
    if (deliveryFails) {
      throw FirebaseAuthException(code: 'network-request-failed');
    }
  }
}

class _RegistrationAuth extends Fake implements FirebaseAuth {
  _RegistrationAuth(this.user);
  final User user;

  @override
  Future<UserCredential> createUserWithEmailAndPassword({
    required String email,
    required String password,
  }) async => _RegistrationCredential(user);
}

class _RegistrationCredential extends Fake implements UserCredential {
  _RegistrationCredential(this.user);
  @override
  final User user;
}

class _SignInAuth extends Fake implements FirebaseAuth {
  _SignInAuth(this.identity);

  final StreamController<User?> identity;
  final completion = Completer<UserCredential>();

  @override
  Future<UserCredential> signInWithEmailAndPassword({
    required String email,
    required String password,
  }) {
    identity.add(_Identity());
    return completion.future;
  }
}

void main() {
  setUp(() {
    final dispatcher = TestWidgetsFlutterBinding.instance.platformDispatcher;
    dispatcher.localesTestValue = const [Locale('en')];
    addTearDown(dispatcher.clearLocalesTestValue);
  });

  for (final fails in [false, true]) {
    testWidgets(
      'customer sees account creation outcome when email delivery fails: $fails',
      (tester) async {
        final user = _RegisteredGuest(deliveryFails: fails);
        final auth = _RegistrationAuth(user);
        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              identityProvider.overrideWith((ref) => Stream.value(user)),
              authProvider.overrideWithValue(auth),
              accountProvider.overrideWith((ref) async {
                final current = ref.watch(identityProvider).asData?.value;
                return current?.emailVerified == true
                    ? Account(primaryRole: null, branchIds: [])
                    : null;
              }),
              offlineProvider.overrideWith((ref) => Stream.value(false)),
            ],
            child: const DineFlowApp(),
          ),
        );
        await tester.pumpAndSettle();
        final container = ProviderScope.containerOf(
          tester.element(find.byType(DineFlowApp)),
        );
        await container
            .read(registrationProvider.notifier)
            .submit(
              auth,
              email: 'guest@example.test',
              password: 'fixture-password',
              name: 'Guest',
            );
        await tester.pumpAndSettle();
        expect(find.textContaining('Account created.'), findsOneWidget);
        expect(
          find.textContaining(fails ? 'could not be sent' : 'spam folder'),
          findsOneWidget,
        );
        expect(find.text('I verified my email'), findsOneWidget);

        user.verified = true;
        container.invalidate(identityProvider);
        await tester.pumpAndSettle();
        expect(find.textContaining('Account created.'), findsNothing);
        expect(
          container
              .read(routerProvider)
              .routeInformationProvider
              .value
              .uri
              .path,
          '/menu',
        );
      },
    );
  }

  Widget app(
    AccountRole role,
    Dio api, {
    List<AccountRole> roles = const [],
    Stream<User?>? identity,
  }) => ProviderScope(
    overrides: [
      identityProvider.overrideWith(
        (ref) => identity ?? Stream.value(_Identity()),
      ),
      accountProvider.overrideWith(
        (ref) async =>
            Account(primaryRole: role, roles: roles, branchIds: ['b-q1']),
      ),
      offlineProvider.overrideWith((ref) => Stream.value(false)),
      apiProvider.overrideWithValue(api),
      adminBranchesProvider.overrideWith(
        (ref) async => [
          (id: 'b-q1', name: 'Branch 1'),
          (id: 'b-q2', name: 'Branch 2'),
        ],
      ),
    ],
    child: const DineFlowApp(),
  );

  testWidgets(
    'manager uses scoped reports, tables and orders on a narrow screen',
    (tester) async {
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
            final data = switch (request.path) {
              'branches' => [
                {'id': 'b-q1', 'name': 'Branch 1'},
                {'id': 'b-q2', 'name': 'Branch 2'},
              ],
              'admin/branches/b-q1/reports/revenue' => {
                'cash_revenue': 45000,
                'orders_paid': 1,
              },
              _ => <Json>[],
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
      await tester.pumpWidget(app(AccountRole.manager, dio));
      await tester.pumpAndSettle();
      expect(find.text('Branch 1'), findsOneWidget);
      expect(find.text('Branch 2'), findsNothing);
      expect(calls.any((r) => r.path.endsWith('reports/revenue')), isTrue);
      await tester.tap(find.widgetWithText(Tab, 'Manage tables'));
      await tester.pumpAndSettle();
      expect(find.byTooltip('Add table'), findsOneWidget);
      expect(calls.any((r) => r.path == 'branches/b-q1/tables'), isTrue);
      await tester.tap(find.widgetWithText(Tab, 'Orders'));
      await tester.pumpAndSettle();
      expect(calls.any((r) => r.path == 'branches/b-q1/orders'), isTrue);
      final secured = calls.where(
        (r) => r.headers.containsKey('Authorization'),
      );
      expect(secured, isNotEmpty);
      expect(
        secured.every((r) => r.headers['X-DineFlow-Role'] == 'manager'),
        isTrue,
      );
      expect(
        calls.any(
          (r) => r.path == 'admin/branches' || r.path.contains('/b-q2/'),
        ),
        isFalse,
      );
      expect(tester.takeException(), isNull);
    },
  );

  for (final granted in [true, false]) {
    testWidgets(
      'sign-in honors the requested workspace when granted: $granted',
      (tester) async {
        final identity = StreamController<User?>();
        addTearDown(identity.close);
        final auth = _SignInAuth(identity);
        final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
        addTearDown(dio.close);
        final requests = <RequestOptions>[];
        dio.interceptors.add(
          InterceptorsWrapper(
            onRequest: (request, handler) {
              requests.add(request);
              handler.resolve(
                Response(
                  requestOptions: request,
                  data: {
                    'data': request.path == 'branches'
                        ? [
                            {'id': 'b-q1', 'name': 'Branch 1'},
                          ]
                        : <Json>[],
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
              authProvider.overrideWithValue(auth),
              identityProvider.overrideWith((ref) => identity.stream),
              accountProvider.overrideWith(
                (ref) async => Account(
                  primaryRole: AccountRole.admin,
                  roles: granted ? [AccountRole.staff] : [],
                  branchIds: granted ? ['b-q1'] : [],
                ),
              ),
              apiProvider.overrideWithValue(dio),
              offlineProvider.overrideWith((ref) => Stream.value(false)),
            ],
            child: const DineFlowApp(),
          ),
        );
        identity.add(null);
        await tester.pumpAndSettle();
        final container = ProviderScope.containerOf(
          tester.element(find.byType(DineFlowApp)),
        );
        final restaurant = find.text('Restaurant staff');
        await tester.ensureVisible(restaurant);
        await tester.tap(restaurant);
        await tester.pumpAndSettle();
        final staff = find.text('Waitstaff');
        await tester.ensureVisible(staff);
        await tester.tap(staff);
        await tester.pumpAndSettle();
        final fields = find.byType(TextFormField);
        await tester.enterText(fields.at(0), 'staff@example.test');
        await tester.enterText(fields.at(1), 'test-password');
        final signIn = find.widgetWithText(DineAction, 'Sign in');
        await tester.ensureVisible(signIn);
        await tester.tap(signIn);
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 350));
        expect(container.read(activeRoleProvider), isNull);
        expect(container.read(identityProvider).asData?.value?.uid, 'mock-uid');

        auth.completion.complete(_Credential());
        await tester.pumpAndSettle();
        if (granted) {
          expect(container.read(activeRoleProvider), AccountRole.staff);
          expect(
            requests.any(
              (request) =>
                  request.path == 'branches/b-q1/tables' &&
                  request.headers['X-DineFlow-Role'] == 'staff',
            ),
            isTrue,
          );
        } else {
          expect(container.read(activeRoleProvider), isNull);
          expect(find.text('Choose a workspace'), findsOneWidget);
          expect(
            find.text(
              'This role is no longer available. Choose another workspace.',
            ),
            findsOneWidget,
          );
          expect(find.text('Administrator'), findsOneWidget);
        }
        expect(
          requests.any((request) => request.path.startsWith('admin/')),
          isFalse,
        );
        expect(tester.takeException(), isNull);
      },
    );
  }

  testWidgets(
    'staff cannot open the admin URL; admin keeps branch and identity across workspaces',
    (tester) async {
      tester.view.physicalSize = const Size(360, 640);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
      addTearDown(dio.close);
      final requests = <RequestOptions>[];
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (request, handler) {
            requests.add(request);
            handler.resolve(
              Response(
                requestOptions: request,
                data: {
                  'data': switch (request.path) {
                    'branches' => [
                      {'id': 'b-q1', 'name': 'Branch 1'},
                      {'id': 'b-q2', 'name': 'Branch 2'},
                    ],
                    _ when request.path.endsWith('service-desk') => {
                      'payments': [],
                      'participants': [],
                      'support': [],
                    },
                    _ when request.path.endsWith('revenue') => {
                      'cash_revenue': 0,
                      'orders_paid': 0,
                    },
                    _ => <Json>[],
                  },
                  'meta': {'last_page': 1},
                },
              ),
            );
          },
        ),
      );
      await tester.pumpWidget(app(AccountRole.staff, dio));
      await tester.pumpAndSettle();
      final container = ProviderScope.containerOf(
        tester.element(find.byType(DineFlowApp)),
      );
      container.read(routerProvider).go('/workspace/admin');
      await tester.pumpAndSettle();
      expect(find.text('Administrator'), findsNothing);
      expect(find.text('Waitstaff'), findsOneWidget);
      expect(
        requests.any((request) => request.path.startsWith('admin/')),
        isFalse,
      );
      expect(tester.takeException(), isNull);

      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pumpAndSettle();
      await tester.pumpWidget(
        app(
          AccountRole.admin,
          dio,
          roles: [AccountRole.staff, AccountRole.kitchen],
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Choose a workspace'), findsOneWidget);
      expect(find.text('Cashier'), findsNothing);
      await tester.tap(find.text('Administrator'));
      await tester.pumpAndSettle();
      expect(find.text('Overview'), findsWidgets);
      final admin = ProviderScope.containerOf(
        tester.element(find.byType(DineFlowApp)),
      );
      admin.read(operationalBranchProvider.notifier).select('b-q2');
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('Switch workspace'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Kitchen').last);
      await tester.pumpAndSettle();
      expect(find.text('Kitchen display'), findsOneWidget);
      expect(find.text('Branch 1'), findsOneWidget);
      expect(
        requests.any(
          (request) =>
              request.path == 'branches/b-q1/kitchen/orders' &&
              request.headers['X-DineFlow-Role'] == 'kitchen',
        ),
        isTrue,
      );
      expect(admin.read(identityProvider).requireValue?.uid, 'mock-uid');
      expect(
        admin.read(accountProvider).requireValue?.primaryRole,
        AccountRole.admin,
      );
      admin.read(routerProvider).go('/workspace/admin');
      await tester.pumpAndSettle();
      expect(find.text('Kitchen display'), findsOneWidget);
      expect(
        requests.any(
          (request) =>
              request.path.startsWith('admin/') &&
              request.headers['X-DineFlow-Role'] == 'admin',
        ),
        isTrue,
      );
      await tester.tap(find.byTooltip('Switch workspace'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Administrator').last);
      await tester.pumpAndSettle();
      expect(admin.read(activeRoleProvider), AccountRole.admin);
      await tester.tap(find.byTooltip('Switch workspace'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Waitstaff').last);
      await tester.pumpAndSettle();
      expect(admin.read(activeRoleProvider), AccountRole.staff);
      await tester.tap(find.text('Đơn hàng'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Hàng đợi'));
      await tester.pumpAndSettle();
      expect(
        requests.any(
          (request) =>
              request.path == 'branches/b-q1/queue' &&
              request.headers['X-DineFlow-Role'] == 'staff',
        ),
        isTrue,
      );
      expect(
        requests.any(
          (request) =>
              request.path == 'branches/b-q1/tables' &&
              request.headers['X-DineFlow-Role'] == 'staff',
        ),
        isTrue,
      );
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets(
    'revoked roles reload the profile and Firebase sign-out clears the choice',
    (tester) async {
      final identity = StreamController<User?>();
      addTearDown(identity.close);
      final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
      addTearDown(dio.close);
      final requests = <RequestOptions>[];
      var granted = ['staff', 'kitchen', 'customer'];
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (request, handler) {
            requests.add(request);
            if (request.path.endsWith('kitchen/orders')) {
              granted = ['staff'];
              handler.reject(
                DioException.badResponse(
                  statusCode: 403,
                  requestOptions: request,
                  response: Response(
                    requestOptions: request,
                    statusCode: 403,
                    data: {'code': 'role_not_granted'},
                  ),
                ),
              );
              return;
            }
            handler.resolve(
              Response(
                requestOptions: request,
                data: {
                  'data': request.path == 'auth/me'
                      ? {
                          'role': 'staff',
                          'roles': granted,
                          'status': 'active',
                          'branch_ids': ['b-q1'],
                        }
                      : request.path.endsWith('service-desk')
                      ? {'payments': [], 'participants': [], 'support': []}
                      : <Json>[],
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
      identity.add(_Identity());
      await tester.pumpAndSettle();
      final container = ProviderScope.containerOf(
        tester.element(find.byType(DineFlowApp)),
      );
      expect(find.text('Choose a workspace'), findsOneWidget);
      expect(find.text('Administrator'), findsNothing);
      await tester.tap(find.text('Kitchen'));
      await tester.pump(const Duration(milliseconds: 100));
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.text('Waitstaff'), findsOneWidget);
      expect(find.text('Kitchen'), findsNothing);
      expect(
        requests.where((request) => request.path == 'auth/me'),
        hasLength(2),
      );
      expect(container.read(roleSelectionProvider), isNull);
      expect(container.read(activeRoleProvider), AccountRole.staff);
      identity.add(null);
      await tester.pumpAndSettle();
      expect(container.read(roleSelectionProvider), isNull);
      expect(container.read(activeRoleProvider), isNull);
      identity.add(_Identity());
      await tester.pumpAndSettle();
      expect(find.text('Waitstaff'), findsOneWidget);
    },
  );

  testWidgets(
    'kitchen reports loading, permission failure, and retry emptiness',
    (tester) async {
      final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
      addTearDown(dio.close);
      final started = Completer<void>();
      final finish = Completer<void>();
      var count = 0;
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (request, handler) async {
            if (request.path.endsWith('kitchen/orders') && ++count == 1) {
              started.complete();
              await finish.future;
              handler.reject(
                DioException.badResponse(
                  statusCode: 403,
                  requestOptions: request,
                  response: Response(requestOptions: request, statusCode: 403),
                ),
              );
            } else {
              handler.resolve(
                Response(
                  requestOptions: request,
                  data: {
                    'data': [],
                    'meta': {'last_page': 1},
                  },
                ),
              );
            }
          },
        ),
      );
      await tester.pumpWidget(app(AccountRole.kitchen, dio));
      for (var i = 0; i < 8 && !started.isCompleted; i++) {
        await tester.pump(const Duration(milliseconds: 30));
      }
      expect(started.isCompleted, isTrue);
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
      finish.complete();
      await tester.pumpAndSettle();
      expect(find.byTooltip('Refresh'), findsOneWidget);
      await tester.tap(find.byTooltip('Refresh'));
      await tester.pumpAndSettle();
      expect(find.text('No orders to show.'), findsOneWidget);
    },
  );

  testWidgets(
    'admin assigns an existing staff member to a branch and reloads the list',
    (tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
      addTearDown(dio.close);
      final calls = <RequestOptions>[];
      var row = <String, dynamic>{
        'id': 42,
        'name': 'Linh',
        'role': 'staff',
        'status': 'active',
        'branch_ids': ['b-q1'],
      };
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (request, handler) {
            calls.add(request);
            if (request.path == 'admin/staff/42') {
              row = {...row, ...request.data as Json};
            }
            final data = switch (request.path) {
              'admin/branches/b-q1/staff' => [row],
              'admin/staff/42' => row,
              'admin/branches/b-q1/reports/revenue' => {
                'cash_revenue': 0,
                'orders_paid': 0,
              },
              _ => <Json>[],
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
      await tester.pumpWidget(app(AccountRole.admin, dio));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Quản lý'));
      await tester.pumpAndSettle();
      await tester.tap(find.byType(DropdownButton<AdminSection>));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Staff management').last);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Linh'));
      await tester.pumpAndSettle();
      final branch = find.widgetWithText(FilterChip, 'Branch 2');
      await tester.ensureVisible(branch);
      await tester.tap(branch);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Save'));
      await tester.pumpAndSettle();
      final save = calls.singleWhere((request) => request.method == 'PATCH');
      expect(save.path, 'admin/staff/42');
      expect((save.data as Json)['branch_ids'], ['b-q1', 'b-q2']);
      expect((save.data as Json)['role'], 'staff');
      expect(
        calls.where((request) => request.path == 'admin/branches/b-q1/staff'),
        hasLength(2),
      );
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets('staff verifies cash from the table service desk', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
    addTearDown(dio.close);
    final calls = <RequestOptions>[];
    var paid = false;
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (request, handler) {
          calls.add(request);
          if (request.path.endsWith('/confirm')) paid = true;
          handler.resolve(
            Response(
              requestOptions: request,
              data: {
                'data': request.path.endsWith('/service-desk')
                    ? {
                        'participants': [],
                        'support': [],
                        'payments': paid
                            ? []
                            : [
                                {
                                  'id': 'payment-1',
                                  'method': 'cash',
                                  'amount': 45000,
                                  'table_name': 'Table A',
                                  'reference': 'DFDEMO',
                                },
                              ],
                      }
                    : <Json>[],
                'meta': {'last_page': 1},
              },
            ),
          );
        },
      ),
    );
    await tester.pumpWidget(app(AccountRole.staff, dio));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Thông báo'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Table A'), findsOneWidget);
    await tester.tap(find.byTooltip('Kiểm tra thanh toán'));
    await tester.pumpAndSettle();
    await tester.tap(
      find.widgetWithText(FilledButton, 'Đã kiểm tra và nhận đủ tiền'),
    );
    await tester.pumpAndSettle();
    expect(find.text('Hiện chưa có yêu cầu cần xử lý.'), findsOneWidget);
    final payment = calls.singleWhere(
      (request) => request.path.endsWith('/confirm'),
    );
    expect(payment.path, 'branches/b-q1/payments/payment-1/confirm');
    expect(payment.data, {'verified': true});
    expect(tester.takeException(), isNull);
  });
}
