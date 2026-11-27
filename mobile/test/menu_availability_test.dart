import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/core/authorized_api.dart';
import 'package:mobile/features/operations/presentation/menu_availability.dart';
import 'package:mobile/l10n/app_localizations.dart';

void main() {
  for (final fail in [false, true]) {
    testWidgets(
      fail
          ? 'sold-out failure keeps the current state'
          : 'kitchen confirms branch-specific sold-out update',
      (tester) async {
        tester.view.physicalSize = const Size(390, 844);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);
        final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
        addTearDown(dio.close);
        var available = true;
        final writes = <RequestOptions>[];
        dio.interceptors.add(
          InterceptorsWrapper(
            onRequest: (request, handler) {
              if (request.method == 'PATCH') {
                writes.add(request);
                if (fail) {
                  handler.reject(
                    DioException(
                      requestOptions: request,
                      response: Response(
                        requestOptions: request,
                        statusCode: 503,
                      ),
                    ),
                  );
                  return;
                }
                available = (request.data as Json)['is_available'] as bool;
                handler.resolve(
                  Response(
                    requestOptions: request,
                    data: {
                      'data': {'is_available': available},
                    },
                  ),
                );
                return;
              }
              handler.resolve(
                Response(
                  requestOptions: request,
                  data: {
                    'data': [
                      {
                        'id': 'dish-1',
                        'name': 'Trà đào',
                        'is_available': available,
                        'can_sell': true,
                      },
                      {
                        'id': 'dish-2',
                        'name': 'Món ngừng bán',
                        'is_available': true,
                        'can_sell': false,
                      },
                    ],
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
              authorizedApiProvider.overrideWithValue(
                AuthorizedApi(dio, (_) async => 'token'),
              ),
            ],
            child: const MaterialApp(
              locale: Locale('vi'),
              localizationsDelegates: AppLocalizations.localizationsDelegates,
              supportedLocales: AppLocalizations.supportedLocales,
              home: Scaffold(body: MenuAvailability(branch: 'q1')),
            ),
          ),
        );
        await tester.pumpAndSettle();
        final switches = find.byType(SwitchListTile);
        expect(tester.widget<SwitchListTile>(switches.last).onChanged, isNull);
        await tester.tap(switches.first);
        await tester.pumpAndSettle();
        expect(writes, isEmpty);
        await tester.tap(find.text('Hủy'));
        await tester.pumpAndSettle();
        expect(writes, isEmpty);
        await tester.tap(switches.first);
        await tester.pumpAndSettle();
        await tester.tap(find.text('Xác nhận'));
        await tester.pumpAndSettle();
        expect(writes.single.path, 'branches/q1/kitchen/availability/dish-1');
        expect(writes.single.data, {'is_available': false});
        expect(tester.widget<SwitchListTile>(switches.first).value, fail);
        expect(tester.takeException(), isNull);
        await tester.pumpWidget(const SizedBox.shrink());
      },
    );
  }
}
