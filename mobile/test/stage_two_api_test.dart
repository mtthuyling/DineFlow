import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/core/authorized_api.dart';
import 'package:mobile/features/auth/domain/account.dart';
import 'package:mobile/features/menu/data/cart.dart';
import 'package:mobile/features/operations/data/operations_api.dart';

void main() {
  test('manager keeps its own workspace and role-specific branch scope', () {
    final account = Account.fromJson({
      'status': 'active',
      'role': 'manager',
      'roles': ['manager', 'staff'],
      'branch_ids': ['q1', 'q3'],
      'role_branch_ids': {
        'manager': ['q1'],
        'staff': ['q3'],
      },
    });
    expect(account.primaryRole, AccountRole.manager);
    expect(account.branchesFor(AccountRole.manager), ['q1']);
    expect(account.branchesFor(AccountRole.staff), ['q3']);
    expect(account.canActivate(AccountRole.admin), isFalse);
    expect(account.canActivate(AccountRole.kitchen), isFalse);
  });

  test(
    'a stale role cannot send an API request once Firebase returns its token',
    () async {
      final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
      addTearDown(dio.close);
      final token = Completer<String?>();
      var current = true;
      var sent = false;
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (request, handler) {
            sent = true;
            handler.resolve(
              Response(requestOptions: request, data: <String, dynamic>{}),
            );
          },
        ),
      );
      final api = AuthorizedApi(
        dio,
        (_) => token.future,
        role: AccountRole.admin,
        isCurrent: () => current,
      );
      final request = api.request('GET', 'admin/branches');
      current = false;
      token.complete('test-identity');
      await expectLater(
        request,
        throwsA(
          isA<DioException>().having(
            (error) => error.type,
            'type',
            DioExceptionType.cancel,
          ),
        ),
      );
      expect(sent, isFalse);
    },
  );

  test('authenticated client retries a 401 once and operations send contract payloads', () async {
    final requests = <RequestOptions>[];
    final tokenCalls = <bool>[];
    final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
    addTearDown(dio.close);
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (request, handler) {
          requests.add(request);
          if (requests.length == 1 || request.path == 'denied') {
            handler.reject(
              DioException.badResponse(
                statusCode: requests.length == 1 ? 401 : 403,
                requestOptions: request,
                response: Response(
                  requestOptions: request,
                  statusCode: requests.length == 1 ? 401 : 403,
                ),
              ),
            );
            return;
          }
          handler.resolve(
            Response(
              requestOptions: request,
              data: {
                'data': <Json>[],
                'meta': {'last_page': 1},
              },
            ),
          );
        },
      ),
    );
    final authorized = AuthorizedApi(dio, (refresh) async {
      tokenCalls.add(refresh);
      return refresh ? 'refreshed-test-identity' : 'test-identity';
    }, role: AccountRole.kitchen);
    final api = OperationsApi(authorized);
    await api.list((
      branch: 'b-q1',
      view: OrderView.kitchen,
      table: null,
      status: 'working',
      page: 2,
    ), CancelToken());
    expect(requests[0].path, 'branches/b-q1/kitchen/orders');
    expect(requests[0].headers['X-DineFlow-Role'], 'kitchen');
    expect(requests[1].headers['X-DineFlow-Role'], 'kitchen');
    expect(requests[1].queryParameters, {'page': 2, 'status': 'working'});
    expect(
      requests[1].headers['Authorization'],
      'Bearer refreshed-test-identity',
    );
    expect(tokenCalls, [false, true]);
    await api.prepare('b-q1', 'some-order', 7, ready: true);
    expect(requests.last.method, 'PATCH');
    expect(
      requests.last.path,
      'branches/b-q1/kitchen/orders/some-order/items/7',
    );
    expect(requests.last.data, {'status': 'ready'});
    await api.transition('b-q1', 'some-order', OrderAction.payment);
    expect(requests.last.path, 'branches/b-q1/orders/some-order/payment');
    expect(requests.last.data, {'method': 'cash'});
    await expectLater(
      authorized.request('GET', 'denied'),
      throwsA(isA<DioException>()),
    );
    expect(tokenCalls.last, false);
    expect(tokenCalls.where((refresh) => refresh).length, 1);
  });

  test(
    'sends canonical dish options and follows only the matching table session',
    () async {
      final requests = <RequestOptions>[];
      final dio = Dio(BaseOptions(baseUrl: 'https://example.test/'));
      addTearDown(dio.close);
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (request, handler) {
            requests.add(request);
            handler.resolve(
              Response(
                requestOptions: request,
                data: {'data': <String, dynamic>{}},
              ),
            );
          },
        ),
      );
      const drink = (id: 'tea', name: 'Tea', description: null, price: 45000);
      const size = (id: 2, name: 'Large', price: 5000);
      const pearl = (id: 5, name: 'Pearl', price: 4000);
      const jelly = (id: 3, name: 'Jelly', price: 1000);
      const option = CartLine(
        drink,
        2,
        size: size,
        toppings: [pearl, jelly],
        removed: [(id: 9, name: 'Ice', price: 0)],
        note: 'No ice',
      );
      expect(option.unitPrice, 55000);
      expect(option.key, option.withQuantity(3).key);
      expect(option.key, isNot(const CartLine(drink, 2).key));
      final api = TableOrderApi(AuthorizedApi(dio, (_) async => 'test-user'));
      await api.quote('branch', [option], 'test-table-session', CancelToken());
      await api.place(
        'branch',
        [option],
        'test-table-session',
        'version',
        'key',
        CancelToken(),
      );
      await api.status('branch', 'order', 'test-table-session', CancelToken());
      expect(requests[0].path, 'order-quotes');
      expect(requests[0].data, {
        'branch_id': 'branch',
        'items': [
          {
            'menu_item_id': 'tea',
            'quantity': 2,
            'size_id': 2,
            'topping_ids': [3, 5],
            'removed_ingredient_ids': [9],
            'note': 'No ice',
          },
        ],
      });
      expect(requests[1].data, {
        ...requests[0].data as Json,
        'quote_version': 'version',
      });
      expect(requests[1].headers['Idempotency-Key'], 'key');
      expect(requests[2].path, 'orders/order');
      expect(requests[2].queryParameters, {'branch_id': 'branch'});
      expect(requests[2].headers['X-Table-Session'], 'test-table-session');
      expect(requests[2].headers['Authorization'], 'Bearer test-user');
    },
  );
}
