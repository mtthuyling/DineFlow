import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/app.dart';
import 'package:mobile/core/network.dart';
import 'package:mobile/features/auth/domain/account.dart';

void main() {
  setUp(() {
    final dispatcher = TestWidgetsFlutterBinding.instance.platformDispatcher;
    dispatcher.localesTestValue = const [Locale('vi')];
    addTearDown(dispatcher.clearLocalesTestValue);
  });

  Widget app({bool offline = false}) => ProviderScope(
    overrides: [offlineProvider.overrideWith((ref) => Stream.value(offline))],
    child: const DineFlowApp(),
  );

  testWidgets('shows unavailable sign-in and allows browsing as a guest', (
    tester,
  ) async {
    await tester.pumpWidget(app());
    await tester.pumpAndSettle();

    expect(find.text('DineFlow'), findsOneWidget);
    expect(
      find.text('Dịch vụ đăng nhập chưa sẵn sàng trên bản cài này.'),
      findsOneWidget,
    );
    final login = tester.widget<FilledButton>(
      find.widgetWithText(FilledButton, 'Đăng nhập'),
    );
    expect(login.onPressed, isNull);

    await tester.ensureVisible(find.text('Xem thực đơn với tư cách khách'));
    await tester.tap(find.text('Xem thực đơn với tư cách khách'));
    await tester.pumpAndSettle();

    expect(find.text('Thực đơn'), findsOneWidget);
    expect(find.text('Ứng dụng chưa có địa chỉ API DineFlow.'), findsOneWidget);
  });

  testWidgets('displays the offline status on sign-in', (tester) async {
    await tester.pumpWidget(app(offline: true));
    await tester.pumpAndSettle();

    expect(find.text('Thiết bị đang ngoại tuyến.'), findsOneWidget);
  });

  testWidgets('redirects a guest away from an operational deep link', (
    tester,
  ) async {
    await tester.pumpWidget(app());
    await tester.pumpAndSettle();
    final container = ProviderScope.containerOf(
      tester.element(find.byType(DineFlowApp)),
    );

    container.read(routerProvider).go('/workspace/admin');
    await tester.pumpAndSettle();

    expect(find.text('Quản trị'), findsNothing);
    expect(find.widgetWithText(FilledButton, 'Đăng nhập'), findsOneWidget);
  });

  test('parses an active cashier with branch scope', () {
    final account = Account.fromJson({
      'role': 'cashier',
      'status': 'active',
      'branch_ids': ['b-q1'],
    });
    expect(account.role.route, '/workspace/cashier');
    expect(account.branchIds, ['b-q1']);
  });

  test('refuses a locked account or an operational role without a branch', () {
    expect(
      () => Account.fromJson({'status': 'locked'}),
      throwsA(isA<LockedAccount>()),
    );
    expect(
      () => Account.fromJson({
        'role': 'kitchen',
        'status': 'active',
        'branch_ids': [],
      }),
      throwsFormatException,
    );
  });
}
