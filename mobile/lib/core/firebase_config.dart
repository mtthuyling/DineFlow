import 'package:firebase_core/firebase_core.dart';

FirebaseOptions? firebaseWebOptions() {
  const apiKey = String.fromEnvironment('DINEFLOW_FIREBASE_API_KEY');
  const appId = String.fromEnvironment('DINEFLOW_FIREBASE_APP_ID');
  const sender = String.fromEnvironment(
    'DINEFLOW_FIREBASE_MESSAGING_SENDER_ID',
  );
  const project = String.fromEnvironment('DINEFLOW_FIREBASE_PROJECT_ID');
  const authDomain = String.fromEnvironment('DINEFLOW_FIREBASE_AUTH_DOMAIN');
  if ([
    apiKey,
    appId,
    sender,
    project,
    authDomain,
  ].any((value) => value.isEmpty)) {
    return null;
  }
  return const FirebaseOptions(
    apiKey: apiKey,
    appId: appId,
    messagingSenderId: sender,
    projectId: project,
    authDomain: authDomain,
  );
}
