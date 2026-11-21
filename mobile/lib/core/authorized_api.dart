import 'package:dio/dio.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../features/auth/data/active_role.dart';
import '../features/auth/data/session.dart';
import '../features/auth/domain/account.dart';
import 'network.dart';

typedef Json = Map<String, dynamic>;

final authorizedApiProvider = Provider<AuthorizedApi>((ref) {
  final api = ref.watch(apiProvider);
  final user = ref.watch(identityProvider).asData?.value;
  final role = ref.watch(activeRoleProvider);
  if (api == null || user == null || role == null) {
    throw StateError('API unavailable');
  }
  return AuthorizedApi(
    api,
    (refresh) => user.getIdToken(refresh),
    role: role,
    isCurrent: () =>
        ref.mounted &&
        ref.read(activeRoleProvider) == role &&
        ref.read(identityProvider).asData?.value?.uid == user.uid,
    onSessionChanged: () => ref.invalidate(accountProvider),
  );
});

class AuthorizedApi {
  const AuthorizedApi(
    this._api,
    this._token, {
    this.role,
    this.isCurrent,
    this.onSessionChanged,
  });

  final Dio _api;
  final Future<String?> Function(bool) _token;
  final AccountRole? role;
  final bool Function()? isCurrent;
  final void Function()? onSessionChanged;

  Future<Json> request(
    String method,
    String path, {
    Json? data,
    Json? query,
    Map<String, String> headers = const {},
    CancelToken? cancel,
  }) async {
    void ensureCurrent() {
      if (isCurrent?.call() == false) {
        throw DioException(
          requestOptions: RequestOptions(path: path),
          type: DioExceptionType.cancel,
        );
      }
    }

    Future<Json> send(bool refresh) async {
      ensureCurrent();
      final token = await _token(refresh);
      ensureCurrent();
      if (token == null || token.isEmpty) throw StateError('Missing ID token');
      final result = await _api.request<Json>(
        path,
        data: data,
        queryParameters: query,
        cancelToken: cancel,
        options: Options(
          method: method,
          followRedirects: false,
          headers: {
            ...headers,
            'Authorization': 'Bearer $token',
            if (role != null) 'X-DineFlow-Role': role!.name,
          },
        ),
      );
      ensureCurrent();
      return result.data!;
    }

    try {
      try {
        return await send(false);
      } on DioException catch (error) {
        // Laravel trả 401 trước khi ghi dữ liệu. Chỉ làm mới token một lần.
        if (error.response?.statusCode != 401) rethrow;
        return await send(true);
      }
    } on DioException catch (error) {
      final response = error.response;
      final body = response?.data;
      final denied =
          response?.statusCode == 403 &&
          body is Map &&
          const {
            'role_not_granted',
            'account_locked',
            'profile_missing',
            'firebase_disabled',
            'email_unverified',
            'branch_unassigned',
          }.contains(body['code']);
      if ((denied || response?.statusCode == 401) &&
          isCurrent?.call() != false) {
        onSessionChanged?.call();
      }
      rethrow;
    } on FirebaseAuthException catch (error) {
      if (isCurrent?.call() != false &&
          const {
            'user-token-expired',
            'invalid-user-token',
            'user-disabled',
            'user-not-found',
          }.contains(error.code)) {
        onSessionChanged?.call();
      }
      rethrow;
    }
  }
}

typedef ApiPage<T> = ({List<T> rows, int lastPage});

ApiPage<Json> readPage(Json payload) => (
  rows: (payload['data'] as List).cast<Json>(),
  lastPage: (payload['meta'] as Json)['last_page'] as int,
);

String pathId(Object id) => Uri.encodeComponent(id.toString());
