import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'firebase_api_interceptor.dart';

const apiBaseUrl = String.fromEnvironment('DINEFLOW_API_URL');
const allowLocalWebApi = bool.fromEnvironment('DINEFLOW_LOCAL_WEB_API');

final apiProvider = Provider<Dio?>((ref) {
  final url = Uri.tryParse(apiBaseUrl);
  final localDebug =
      url != null &&
      ((kDebugMode &&
              const {
                'localhost',
                '127.0.0.1',
                '10.0.2.2',
              }.contains(url.host)) ||
          (kIsWeb &&
              allowLocalWebApi &&
              const {'localhost', '127.0.0.1'}.contains(url.host)));
  if (url == null ||
      url.host.isEmpty ||
      (url.scheme != 'https' && !(localDebug && url.scheme == 'http')) ||
      url.userInfo.isNotEmpty ||
      url.hasQuery ||
      url.hasFragment) {
    return null;
  }
  final dio = Dio(
    BaseOptions(
      baseUrl: apiBaseUrl.endsWith('/') ? apiBaseUrl : '$apiBaseUrl/',
      connectTimeout: const Duration(seconds: 10),
      receiveTimeout: const Duration(seconds: 15),
      headers: {'Accept': 'application/json'},
    ),
  );
  dio.interceptors.add(FirebaseApiInterceptor());
  ref.onDispose(() => dio.close(force: true));
  return dio;
});

final offlineProvider = StreamProvider<bool>((ref) async* {
  final connectivity = Connectivity();
  bool offline(List<ConnectivityResult> results) =>
      results.every((result) => result == ConnectivityResult.none);
  yield offline(await connectivity.checkConnectivity());
  yield* connectivity.onConnectivityChanged.map(offline).distinct();
});
