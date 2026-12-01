import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/core/authorized_api.dart';
import 'package:mobile/features/admin/presentation/staff_workspace_permissions.dart';
import 'package:mobile/features/auth/domain/account.dart';
import 'package:mobile/l10n/app_localizations.dart';

Widget _app(Dio dio) => ProviderScope(
  overrides: [
    authorizedApiProvider.overrideWithValue(
      AuthorizedApi(dio, (_) async => 'admin-token', role: AccountRole.admin),
    ),
  ],
  child: MaterialApp(
    locale: const Locale('en'),
    localizationsDelegates: AppLocalizations.localizationsDelegates,
    supportedLocales: AppLocalizations.supportedLocales,
    home: Scaffold(
      body: Builder(
        builder: (context) => FilledButton(
          onPressed: () => editStaffWorkspaces(
            context,
            query: (branch: 'q1', user: '42'),
            name: 'Cook Linh',
            branchName: 'Branch 1',
          ),
          child: const Text('Permissions'),
        ),
      ),
    ),
  ),
);

void main() {
  testWidgets(
    'admin cancels, grants and revokes support while preserving kitchen',
    (tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
      addTearDown(dio.close);
      var enabled = ['kitchen'];
      final writes = <RequestOptions>[];
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (request, handler) {
            if (request.method == 'PUT') {
              writes.add(request);
              enabled = (request.data['roles'] as List).cast<String>();
            }
            handler.resolve(
              Response(
                requestOptions: request,
                data: {
                  'data': {'role': 'kitchen', 'enabled_workspaces': enabled},
                },
              ),
            );
          },
        ),
      );
      await tester.pumpWidget(_app(dio));
      Future<void> open() async {
        await tester.tap(find.text('Permissions'));
        await tester.pumpAndSettle();
      }

      final staff = find.widgetWithText(CheckboxListTile, 'Waitstaff');
      final kitchen = find.widgetWithText(CheckboxListTile, 'Kitchen');
      await open();
      expect(tester.widget<CheckboxListTile>(kitchen).onChanged, isNull);
      await tester.tap(staff);
      await tester.tap(find.text('Cancel'));
      await tester.pumpAndSettle();
      expect(writes, isEmpty);
      await open();
      await tester.tap(staff);
      await tester.pump();
      await tester.tap(find.text('Save'));
      await tester.pumpAndSettle();
      expect(writes.single.path, 'admin/branches/q1/staff/42/workspaces');
      expect(writes.single.headers['X-DineFlow-Role'], 'admin');
      expect(writes.single.data, {
        'roles': ['staff', 'kitchen'],
        'expected_roles': ['kitchen'],
      });
      await open();
      expect(tester.widget<CheckboxListTile>(staff).value, isTrue);
      await tester.tap(staff);
      await tester.pump();
      await tester.tap(find.text('Save'));
      await tester.pumpAndSettle();
      expect(writes.last.data, {
        'roles': ['kitchen'],
        'expected_roles': ['staff', 'kitchen'],
      });
      expect(enabled, ['kitchen']);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets('failed save retains draft and permits retry', (tester) async {
    final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
    addTearDown(dio.close);
    var fail = true;
    var attempts = 0;
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (request, handler) {
          if (request.method == 'PUT') attempts++;
          if (request.method == 'PUT' && fail) {
            handler.reject(
              DioException.badResponse(
                statusCode: 500,
                requestOptions: request,
                response: Response(requestOptions: request, statusCode: 500),
              ),
            );
            return;
          }
          handler.resolve(
            Response(
              requestOptions: request,
              data: {
                'data': {
                  'role': 'kitchen',
                  'enabled_workspaces': ['kitchen'],
                },
              },
            ),
          );
        },
      ),
    );
    await tester.pumpWidget(_app(dio));
    await tester.tap(find.text('Permissions'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(CheckboxListTile, 'Waitstaff'));
    await tester.pump();
    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();
    expect(find.byType(AlertDialog), findsOneWidget);
    expect(attempts, 1);
    expect(
      tester
          .widget<CheckboxListTile>(
            find.widgetWithText(CheckboxListTile, 'Waitstaff'),
          )
          .value,
      isTrue,
    );
    fail = false;
    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();
    expect(find.byType(AlertDialog), findsNothing);
    expect(attempts, 2);
    expect(tester.takeException(), isNull);
  });

  testWidgets('conflict requires a reload before another save', (tester) async {
    final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
    addTearDown(dio.close);
    var enabled = <String>[];
    var conflict = true;
    final writes = <Json>[];
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (request, handler) {
          if (request.method == 'PUT') {
            writes.add(Map<String, dynamic>.from(request.data as Map));
            if (conflict) {
              enabled = ['kitchen'];
              handler.reject(
                DioException.badResponse(
                  statusCode: 409,
                  requestOptions: request,
                  response: Response(requestOptions: request, statusCode: 409),
                ),
              );
              return;
            }
          }
          handler.resolve(
            Response(
              requestOptions: request,
              data: {
                'data': {'role': 'manager', 'enabled_workspaces': enabled},
              },
            ),
          );
        },
      ),
    );
    await tester.pumpWidget(_app(dio));
    await tester.tap(find.text('Permissions'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(CheckboxListTile, 'Waitstaff'));
    await tester.pump();
    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();
    expect(
      find.text('Permissions changed elsewhere. Reload before saving.'),
      findsOneWidget,
    );
    expect(
      tester
          .widget<FilledButton>(find.widgetWithText(FilledButton, 'Save'))
          .onPressed,
      isNull,
    );
    await tester.tap(find.text('Try again'));
    await tester.pumpAndSettle();
    expect(
      tester
          .widget<CheckboxListTile>(
            find.widgetWithText(CheckboxListTile, 'Kitchen'),
          )
          .value,
      isTrue,
    );
    expect(
      tester
          .widget<CheckboxListTile>(
            find.widgetWithText(CheckboxListTile, 'Waitstaff'),
          )
          .value,
      isFalse,
    );
    conflict = false;
    await tester.tap(find.widgetWithText(CheckboxListTile, 'Waitstaff'));
    await tester.pump();
    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();
    expect(writes.last['expected_roles'], ['kitchen']);
    expect(find.byType(AlertDialog), findsNothing);
    expect(tester.takeException(), isNull);
  });
}
