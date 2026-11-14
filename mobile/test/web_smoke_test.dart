@TestOn('browser')
library;

import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile/core/firebase_config.dart';

void main() {
  const live = bool.fromEnvironment('DINEFLOW_WEB_SMOKE');

  test('Firebase Web initializes the configured auth SDK', () async {
    final options = firebaseWebOptions()!;
    final app = await Firebase.initializeApp(options: options);
    final auth = FirebaseAuth.instanceFor(app: app);
    expect(auth.app.options.projectId, options.projectId);
    expect(await auth.authStateChanges().first, isNull);
  }, skip: !live);
}
