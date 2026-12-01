import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'app.dart';
import 'core/firebase_config.dart';
import 'core/firebase_services.dart';
import 'features/auth/data/session.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  var firebaseReady = false;
  try {
    final options = kIsWeb ? firebaseWebOptions() : null;
    if (!kIsWeb || options != null) {
      await Firebase.initializeApp(options: options);
      firebaseReady = true;
      await FirebaseServices.initialize();
    }
  } on FirebaseException {
    // Khách vẫn có thể duyệt thực đơn nếu bản cài chưa có cấu hình Firebase.
  } on PlatformException {
    // Android báo lỗi qua platform channel khi thiếu Firebase resources.
  }
  runApp(
    ProviderScope(
      overrides: [firebaseReadyProvider.overrideWithValue(firebaseReady)],
      child: const DineFlowApp(),
    ),
  );
}
