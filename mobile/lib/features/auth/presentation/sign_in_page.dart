import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:google_sign_in/google_sign_in.dart';

import '../../../core/network.dart';
import '../../../core/ui_errors.dart';
import '../../../l10n/app_localizations.dart';
import '../data/session.dart';

enum _FormMode { signIn, signUp, reset }

class SignInPage extends ConsumerStatefulWidget {
  const SignInPage({super.key});

  @override
  ConsumerState<SignInPage> createState() => _SignInPageState();
}

class _SignInPageState extends ConsumerState<SignInPage> {
  final _form = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _name = TextEditingController();
  _FormMode _mode = _FormMode.signIn;
  String? _message;
  bool _busy = false;
  bool _hidePassword = true;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  void _changeMode(_FormMode mode) => setState(() {
    _mode = mode;
    _message = null;
    _password.clear();
    _hidePassword = true;
  });

  Future<void> _run(Future<void> Function() action) async {
    if (_busy) return;
    final strings = AppLocalizations.of(context);
    setState(() {
      _busy = true;
      _message = null;
    });
    try {
      await action();
    } on GoogleSignInException catch (error) {
      if (mounted && error.code != GoogleSignInExceptionCode.canceled) {
        setState(() => _message = errorMessage(strings, error));
      }
    } catch (error) {
      if (mounted) setState(() => _message = errorMessage(strings, error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _submit(FirebaseAuth auth) async {
    if (!_form.currentState!.validate()) return;
    final email = _email.text.trim();
    final password = _password.text;
    final name = _name.text.trim();
    final strings = AppLocalizations.of(context);
    await _run(() async {
      switch (_mode) {
        case _FormMode.signIn:
          await auth.signInWithEmailAndPassword(
            email: email,
            password: password,
          );
        case _FormMode.signUp:
          await ref
              .read(registrationProvider.notifier)
              .submit(auth, email: email, password: password, name: name);
        case _FormMode.reset:
          try {
            await auth.sendPasswordResetEmail(email: email);
          } on FirebaseAuthException catch (error) {
            if (error.code != 'user-not-found') rethrow;
          }
          if (mounted) setState(() => _message = strings.resetSent);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final strings = AppLocalizations.of(context);
    final auth = ref.watch(authProvider);
    final offline = ref.watch(offlineProvider).asData?.value == true;
    final title = switch (_mode) {
      _FormMode.signIn => strings.signIn,
      _FormMode.signUp => strings.signUp,
      _FormMode.reset => strings.reset,
    };
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: AutofillGroup(
                child: Form(
                  key: _form,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Icon(
                        Icons.restaurant_rounded,
                        size: 44,
                        color: Theme.of(context).colorScheme.primary,
                      ),
                      const SizedBox(height: 12),
                      Text(
                        strings.appName,
                        textAlign: TextAlign.center,
                        style: Theme.of(context).textTheme.headlineLarge,
                      ),
                      const SizedBox(height: 24),
                      Text(
                        title,
                        style: Theme.of(context).textTheme.titleLarge,
                      ),
                      const SizedBox(height: 16),
                      if (_mode == _FormMode.signUp) ...[
                        TextFormField(
                          controller: _name,
                          enabled: !_busy,
                          textCapitalization: TextCapitalization.words,
                          autofillHints: const [AutofillHints.name],
                          decoration: InputDecoration(labelText: strings.name),
                          validator: (value) {
                            final count = value?.trim().characters.length ?? 0;
                            return count < 2 || count > 80
                                ? strings.invalidName
                                : null;
                          },
                        ),
                        const SizedBox(height: 12),
                      ],
                      TextFormField(
                        controller: _email,
                        enabled: !_busy,
                        keyboardType: TextInputType.emailAddress,
                        autocorrect: false,
                        autofillHints: const [AutofillHints.email],
                        decoration: InputDecoration(labelText: strings.email),
                        validator: (value) =>
                            RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$')
                                .hasMatch(value?.trim() ?? '')
                            ? null
                            : strings.invalidEmail,
                      ),
                      if (_mode != _FormMode.reset) ...[
                        const SizedBox(height: 12),
                        TextFormField(
                          controller: _password,
                          enabled: !_busy,
                          obscureText: _hidePassword,
                          autocorrect: false,
                          enableSuggestions: false,
                          autofillHints: [
                            _mode == _FormMode.signUp
                                ? AutofillHints.newPassword
                                : AutofillHints.password,
                          ],
                          decoration: InputDecoration(
                            labelText: strings.password,
                            suffixIcon: IconButton(
                              onPressed: () => setState(
                                () => _hidePassword = !_hidePassword,
                              ),
                              tooltip: _hidePassword
                                  ? strings.showPassword
                                  : strings.hidePassword,
                              icon: Icon(
                                _hidePassword
                                    ? Icons.visibility
                                    : Icons.visibility_off,
                              ),
                            ),
                          ),
                          validator: (value) {
                            if (value == null || value.isEmpty) {
                              return strings.emptyPassword;
                            }
                            return _mode == _FormMode.signUp && value.length < 8
                                ? strings.invalidPassword
                                : null;
                          },
                        ),
                      ],
                      if (_busy) ...[
                        const SizedBox(height: 12),
                        LinearProgressIndicator(
                          semanticsLabel: strings.loading,
                        ),
                      ],
                      const SizedBox(height: 12),
                      if (auth == null || offline || _message != null)
                        Semantics(
                          liveRegion: true,
                          child: Padding(
                            padding: const EdgeInsets.only(bottom: 12),
                            child: Text(
                              _message ??
                                  (offline
                                      ? strings.offline
                                      : strings.authUnavailable),
                            ),
                          ),
                        ),
                      FilledButton(
                        onPressed: auth == null || offline || _busy
                            ? null
                            : () => _submit(auth),
                        child: Text(
                          _mode == _FormMode.reset ? strings.sendReset : title,
                        ),
                      ),
                      if (_mode == _FormMode.signIn) ...[
                        OutlinedButton(
                          onPressed: auth == null || offline || _busy
                              ? null
                              : () => _run(
                                  () => signInWithGoogle(
                                    auth,
                                    ref.read(
                                      googleInitializationProvider.future,
                                    ),
                                  ),
                                ),
                          child: Text(strings.google),
                        ),
                        TextButton(
                          onPressed: _busy
                              ? null
                              : () => _changeMode(_FormMode.reset),
                          child: Text(strings.reset),
                        ),
                        TextButton(
                          onPressed: _busy
                              ? null
                              : () => _changeMode(_FormMode.signUp),
                          child: Text(strings.signUp),
                        ),
                      ] else
                        TextButton(
                          onPressed: _busy
                              ? null
                              : () => _changeMode(_FormMode.signIn),
                          child: Text(strings.backToLogin),
                        ),
                      const Divider(height: 24),
                      TextButton.icon(
                        onPressed: _busy ? null : () => context.go('/menu'),
                        icon: const Icon(Icons.menu_book_outlined),
                        label: Text(strings.guest),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
