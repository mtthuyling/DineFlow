import 'package:dio/dio.dart';
import 'package:firebase_app_check/firebase_app_check.dart';
import 'package:firebase_performance/firebase_performance.dart';

import 'firebase_services.dart';

class FirebaseApiInterceptor extends Interceptor {
  @override
  Future<void> onRequest(
    RequestOptions options,
    RequestInterceptorHandler handler,
  ) async {
    if (FirebaseServices.appCheckReady) {
      try {
        final token = await FirebaseAppCheck.instance.getToken();
        if (token != null) options.headers['X-Firebase-AppCheck'] = token;
      } catch (_) {
        // Backend quyết định chính sách monitor hoặc enforce.
      }
    }
    if (FirebaseServices.performanceReady) {
      try {
        final trace = FirebasePerformance.instance.newTrace('rest_api');
        trace.putAttribute('method', options.method);
        await trace.start();
        options.extra['firebase_trace'] = trace;
      } catch (_) {
        // Không gửi URL, request body hoặc headers vào trace.
      }
    }
    handler.next(options);
  }

  Future<void> _finish(RequestOptions request, int? status) async {
    final trace = request.extra.remove('firebase_trace');
    if (trace is! Trace) return;
    try {
      trace.putAttribute('status', (status ?? 0).toString());
      await trace.stop();
    } catch (_) {
      // Đo lường độc lập với kết quả request.
    }
  }

  @override
  Future<void> onResponse(
    Response response,
    ResponseInterceptorHandler handler,
  ) async {
    await _finish(response.requestOptions, response.statusCode);
    handler.next(response);
  }

  @override
  Future<void> onError(
    DioException err,
    ErrorInterceptorHandler handler,
  ) async {
    await _finish(err.requestOptions, err.response?.statusCode);
    handler.next(err);
  }
}
