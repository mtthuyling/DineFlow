import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/app.dart';
import 'package:mobile/core/network.dart';
import 'package:mobile/features/auth/domain/account.dart';
import 'package:flutter/foundation.dart';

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

  testWidgets('guest can browse the menu', (tester) async {
    // Tránh lỗi shader InkSparkle trong môi trường test.
    debugDefaultTargetPlatformOverride = TargetPlatform.windows;

    try {
      await tester.pumpWidget(app());
      await tester.pumpAndSettle();

      // Kiểm tra thương hiệu DineFlow.
      expect(find.text('DineFlow'), findsOneWidget);

      // Khách có thể xem thực đơn mà không đăng nhập.
      final guestButton = find.text('Khám phá thực đơn');

      await tester.ensureVisible(guestButton);
      await tester.tap(guestButton);
      await tester.pumpAndSettle();

      // Kiểm tra điều hướng và thông báo API.
      expect(find.text('Thực đơn'), findsOneWidget);
      expect(
        find.text('Ứng dụng chưa có địa chỉ API DineFlow.'),
        findsOneWidget,
      );
    } finally {
      // Khôi phục cấu hình test.
      debugDefaultTargetPlatformOverride = null;
    }
  });

  testWidgets('sign-in is disabled when Firebase is unavailable', (
    tester,
  ) async {
    // Tránh lỗi shader InkSparkle trong môi trường test.
    debugDefaultTargetPlatformOverride = TargetPlatform.windows;

    try {
      await tester.pumpWidget(app());
      await tester.pumpAndSettle();

      // Mở biểu mẫu đăng nhập thành viên.
      await tester.tap(find.text('Đăng nhập thành viên'));
      await tester.pumpAndSettle();

      // Firebase chưa sẵn sàng phải hiển thị cảnh báo.
      expect(
        find.text('Dịch vụ đăng nhập chưa sẵn sàng trên bản cài này.'),
        findsOneWidget,
      );

      // Nút đăng nhập phải bị vô hiệu hóa.
      final loginButton = tester.widget<FilledButton>(
        find.widgetWithText(FilledButton, 'Đăng nhập'),
      );

      expect(loginButton.onPressed, isNull);
    } finally {
      // Khôi phục cấu hình trước khi kết thúc test.
      debugDefaultTargetPlatformOverride = null;
    }
  });
  testWidgets('displays the offline status on sign-in', (tester) async {
    // Tránh lỗi InkSparkle khi kiểm thử.
    debugDefaultTargetPlatformOverride = TargetPlatform.windows;

    try {
      await tester.pumpWidget(app(offline: true));
      await tester.pumpAndSettle();

      // Mở biểu mẫu đăng nhập.
      await tester.tap(find.text('Đăng nhập thành viên'));
      await tester.pumpAndSettle();

      // Kiểm tra cảnh báo ngoại tuyến.
      expect(find.text('Thiết bị đang ngoại tuyến.'), findsOneWidget);

      // Không được cho phép đăng nhập khi offline.
      final loginButton = tester.widget<FilledButton>(
        find.widgetWithText(FilledButton, 'Đăng nhập'),
      );

      expect(loginButton.onPressed, isNull);
    } finally {
      // Khôi phục trước khi Flutter kiểm tra kết thúc test.
      debugDefaultTargetPlatformOverride = null;
    }
  });
  testWidgets('redirects a guest away from an operational deep link', (
    tester,
  ) async {
    // Tránh lỗi shader trong môi trường Flutter Test.
    debugDefaultTargetPlatformOverride = TargetPlatform.windows;

    try {
      await tester.pumpWidget(app());
      await tester.pumpAndSettle();

      // Lấy Router của ứng dụng.
      final container = ProviderScope.containerOf(
        tester.element(find.byType(DineFlowApp)),
      );

      // Khách chưa đăng nhập cố truy cập Admin trực tiếp.
      container.read(routerProvider).go('/workspace/admin');
      await tester.pumpAndSettle();

      // Không được hiển thị giao diện quản trị.
      expect(find.text('Quản trị'), findsNothing);

      // Phải quay về màn hình đăng nhập DineFlow.
      expect(find.text('Rất vui được đón bạn!'), findsOneWidget);
      expect(find.text('Đăng nhập thành viên'), findsOneWidget);
    } finally {
      // Khôi phục cấu hình test.
      debugDefaultTargetPlatformOverride = null;
    }
  });
  test('parses an active cashier with branch scope', () {
    final account = Account.fromJson({
      'role': 'cashier',
      'status': 'active',
      'branch_ids': ['b-q1'],
    });
    expect(account.primaryRole?.route, '/workspace/staff');
    expect(account.roles, [AccountRole.staff]);
    expect(account.branchIds, ['b-q1']);
  });

  test('parses the granted roles separately from the primary role', () {
    final account = Account.fromJson({
      'role': 'staff',
      'roles': ['staff', 'kitchen', 'customer', 'kitchen'],
      'active_role': 'admin',
      'status': 'active',
      'branch_ids': ['demo-q1'],
    });
    expect(account.primaryRole, AccountRole.staff);
    expect(account.roles, [AccountRole.staff, AccountRole.kitchen]);
    expect(account.canActivate(AccountRole.admin), isFalse);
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
