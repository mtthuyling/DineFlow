import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';

import 'firebase_services.dart';

Future<String> requestPushToken() async {
  if (!FirebaseServices.pushEnabled ||
      (!kIsWeb && !FirebaseServices.nativeMobile)) {
    throw StateError('Push is not configured.');
  }
  if (kIsWeb && FirebaseServices.vapidKey.isEmpty) {
    throw StateError('Web push is not configured.');
  }
  final messaging = FirebaseMessaging.instance;
  final permission = await messaging.requestPermission();
  if (permission.authorizationStatus != AuthorizationStatus.authorized &&
      permission.authorizationStatus != AuthorizationStatus.provisional) {
    throw StateError('Notification permission is required.');
  }
  // Laravel HTTP v1 hiện nhận registration token.
  // ignore: deprecated_member_use
  final token = await messaging.getToken(
    vapidKey: kIsWeb ? FirebaseServices.vapidKey : null,
  );
  if (token == null || token.isEmpty) {
    throw StateError('Push token unavailable.');
  }
  return token;
}
