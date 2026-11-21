import 'package:dio/dio.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_sign_in/google_sign_in.dart';

import '../../../core/network.dart';
import '../domain/account.dart';

final firebaseReadyProvider = Provider<bool>((ref) => false);
final authProvider = Provider<FirebaseAuth?>(
  (ref) => ref.watch(firebaseReadyProvider) ? FirebaseAuth.instance : null,
);

final identityProvider = StreamProvider<User?>((ref) {
  final auth = ref.watch(authProvider);
  return (auth?.userChanges() ?? Stream<User?>.value(null)).distinct(
    (previous, next) =>
        previous?.uid == next?.uid &&
        previous?.emailVerified == next?.emailVerified,
  );
});

final registrationProvider = NotifierProvider<Registration, bool>(
  Registration.new,
);

class Registration extends Notifier<bool> {
  @override
  bool build() => false;

  Future<void> submit(
    FirebaseAuth auth, {
    required String name,
    required String email,
    required String password,
  }) async {
    if (state) return;
    state = true;
    try {
      final credential = await auth.createUserWithEmailAndPassword(
        email: email,
        password: password,
      );
      final user = credential.user!;
      await user.updateDisplayName(name);
      await user.sendEmailVerification();
    } finally {
      state = false;
    }
  }
}

final accountProvider = FutureProvider.autoDispose<Account?>((ref) async {
  final identity = ref.watch(identityProvider).asData?.value;
  final api = ref.watch(apiProvider);
  if (identity == null || !identity.emailVerified || api == null) return null;

  final cancelToken = CancelToken();
  ref.onDispose(cancelToken.cancel);

  Future<Response<Map<String, dynamic>>> fetch({bool refresh = false}) async {
    // SDK Firebase quản lý phiên. Chỉ giữ ID token trong header của request.
    final token = await identity.getIdToken(refresh);
    if (token == null || token.isEmpty) {
      throw const FormatException('Missing ID token');
    }
    return api.get<Map<String, dynamic>>(
      // Lấy các vai trò trước khi có lựa chọn, kể cả khi quyền vừa được cập nhật.
      'auth/me',
      options: Options(
        followRedirects: false,
        headers: {'Authorization': 'Bearer $token'},
      ),
      cancelToken: cancelToken,
    );
  }

  Response<Map<String, dynamic>> response;
  try {
    response = await fetch();
  } on DioException catch (error) {
    if (error.response?.statusCode != 401) rethrow;
    response = await fetch(refresh: true);
  }
  final data = response.data?['data'];
  if (data is! Map<String, dynamic>) {
    throw const FormatException('Missing account');
  }
  return Account.fromJson(data);
});

final googleInitializationProvider = FutureProvider<void>(
  (ref) => GoogleSignIn.instance.initialize(),
);

Future<void> signOut(FirebaseAuth auth) async {
  final google = auth.currentUser?.providerData.any(
    (provider) => provider.providerId == 'google.com',
  );
  await auth.signOut();
  if (!kIsWeb && google == true) {
    try {
      await GoogleSignIn.instance.signOut();
    } on GoogleSignInException {
      // Phiên Firebase đã kết thúc kể cả khi Google không xóa được trạng thái chọn tài khoản.
    }
  }
}

Future<UserCredential> signInWithGoogle(
  FirebaseAuth auth,
  Future<void> Function() initializeNative,
) async {
  // Chrome cần mở popup ngay trong thao tác bấm. Android dùng credential native.
  if (kIsWeb) {
    return auth.signInWithPopup(GoogleAuthProvider());
  }
  await initializeNative();
  final account = await GoogleSignIn.instance.authenticate();
  final token = account.authentication.idToken;
  if (token == null || token.isEmpty) {
    throw const FormatException('Missing Google ID token');
  }
  return auth.signInWithCredential(
    GoogleAuthProvider.credential(idToken: token),
  );
}
