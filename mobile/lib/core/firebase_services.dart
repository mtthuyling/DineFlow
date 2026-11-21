import 'dart:async';

import 'package:firebase_analytics/firebase_analytics.dart';
import 'package:firebase_app_check/firebase_app_check.dart';
import 'package:firebase_crashlytics/firebase_crashlytics.dart';
import 'package:firebase_performance/firebase_performance.dart';
import 'package:firebase_remote_config/firebase_remote_config.dart';
import 'package:flutter/foundation.dart';

class FirebaseServices {
  static bool analyticsReady = false;
  static bool appCheckReady = false;
  static bool performanceReady = false;
  static bool remoteConfigReady = false;
  static const pushEnabled = bool.fromEnvironment('DINEFLOW_PUSH_ENABLED');
  static const vapidKey = String.fromEnvironment('DINEFLOW_FIREBASE_VAPID_KEY');

  static bool get nativeMobile =>
      !kIsWeb &&
      {
        TargetPlatform.android,
        TargetPlatform.iOS,
      }.contains(defaultTargetPlatform);

  static Future<void> initialize() async {
    if (!kIsWeb && !nativeMobile) return;
    if (const bool.fromEnvironment('DINEFLOW_APP_CHECK_ENABLED')) {
      try {
        const siteKey = String.fromEnvironment('DINEFLOW_RECAPTCHA_SITE_KEY');
        if (!kIsWeb || siteKey.isNotEmpty) {
          await FirebaseAppCheck.instance.activate(
            providerWeb: kIsWeb ? ReCaptchaEnterpriseProvider(siteKey) : null,
            providerAndroid: const AndroidPlayIntegrityProvider(),
            providerApple:
                const AppleAppAttestWithDeviceCheckFallbackProvider(),
          );
          appCheckReady = true;
        }
      } catch (_) {
        // Client chưa đăng ký attestation vẫn có thể dùng API ở chế độ monitor.
      }
    }
    try {
      const enabled = bool.fromEnvironment('DINEFLOW_ANALYTICS_ENABLED');
      await FirebaseAnalytics.instance.setAnalyticsCollectionEnabled(enabled);
      analyticsReady = enabled;
    } catch (_) {
      // Trình duyệt có thể chặn đo lường hoặc không hỗ trợ storage.
    }
    if (nativeMobile) {
      try {
        const enabled = bool.fromEnvironment('DINEFLOW_CRASHLYTICS_ENABLED');
        await FirebaseCrashlytics.instance.setCrashlyticsCollectionEnabled(
          enabled,
        );
        if (enabled) {
          FlutterError.onError = (details) {
            FlutterError.presentError(details);
            unawaited(
              _recordError(
                details.exception,
                details.stack ?? StackTrace.current,
              ),
            );
          };
          final previous = PlatformDispatcher.instance.onError;
          PlatformDispatcher.instance.onError = (error, stack) {
            unawaited(_recordError(error, stack));
            return previous?.call(error, stack) ?? false;
          };
        }
      } catch (_) {
        // Crashlytics chỉ chạy trên nền tảng native được hỗ trợ.
      }
    }
    try {
      const enabled = bool.fromEnvironment('DINEFLOW_PERFORMANCE_ENABLED');
      await FirebasePerformance.instance.setPerformanceCollectionEnabled(
        enabled,
      );
      performanceReady = enabled;
    } catch (_) {
      // Không để SDK đo lường làm gián đoạn đặt món.
    }
    if (const bool.fromEnvironment('DINEFLOW_REMOTE_CONFIG_ENABLED')) {
      try {
        final config = FirebaseRemoteConfig.instance;
        await config.setConfigSettings(
          RemoteConfigSettings(
            fetchTimeout: const Duration(seconds: 5),
            minimumFetchInterval: const Duration(hours: 12),
          ),
        );
        await config.setDefaults({'menu_layout': 'list'});
        await config.fetchAndActivate();
        remoteConfigReady = true;
      } catch (_) {
        // Dùng layout mặc định khi hết quota hoặc mất mạng.
      }
    }
  }

  static bool get gridMenu =>
      remoteConfigReady &&
      FirebaseRemoteConfig.instance.getString('menu_layout') == 'grid';

  static Future<void> event(
    String name, {
    Map<String, Object>? parameters,
  }) async {
    if (!analyticsReady) return;
    try {
      await FirebaseAnalytics.instance.logEvent(
        name: name,
        parameters: parameters,
      );
    } catch (_) {
      // Event chỉ gồm tên nghiệp vụ và vai trò, tránh thông tin nhận dạng.
    }
  }

  static Future<void> _recordError(Object error, StackTrace stack) async {
    try {
      // Chỉ gửi loại lỗi để tránh token, nội dung request hoặc mật khẩu trong message.
      await FirebaseCrashlytics.instance.recordError(
        error.runtimeType.toString(),
        stack,
        fatal: true,
      );
    } catch (_) {
      // Bộ xử lý lỗi không được sinh thêm lỗi.
    }
  }
}
