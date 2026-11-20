import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../core/app_theme.dart';
import '../../../core/network.dart';
import '../../../core/ui_errors.dart';
import '../../../l10n/app_localizations.dart';
import '../data/session.dart';
import 'sign_in_story.dart';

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
  bool _restaurant = false;
  bool _showForm = false;
  String? _workRole;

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
    return Theme(
      data: dineFlowTheme(Brightness.light),
      child: Scaffold(
      backgroundColor: const Color(0xfffffcf8),
      body: SafeArea(
        child: LayoutBuilder(builder: (context, constraints) {
          final compact = constraints.maxWidth <= 760;
          final panel = Padding(
            padding: EdgeInsets.symmetric(horizontal: compact ? 24 : 36, vertical: compact ? 24 : 46),
            child: Center(child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 470),
              child: AutofillGroup(
                child: Form(
                  key: _form,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        strings.authWelcome,
                        style: Theme.of(context).textTheme.headlineMedium?.copyWith(color: const Color(0xff193f33)),
                      ),
                      const SizedBox(height: 8),
                      Text(strings.authAudienceHint),
                      const SizedBox(height: 22),
                      _audience(strings),
                      const SizedBox(height: 22),
                      if (_restaurant) _roles(strings),
                      if (!_restaurant && !_showForm)
                        _welcome(strings),
                      if (_showForm) ...[
                      if (!_restaurant)
                        Align(
                          alignment: Alignment.centerLeft,
                          child: TextButton.icon(
                            onPressed: _busy ? null : () => setState(() {
                              _showForm = false;
                              _changeMode(_FormMode.signIn);
                            }),
                            icon: const Icon(LucideIcons.arrowLeft, size: 16),
                            label: Text(strings.cancel),
                          ),
                        ),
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
                          decoration: InputDecoration(labelText: strings.name, prefixIcon: const Icon(LucideIcons.users, size: 18)),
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
                        decoration: InputDecoration(labelText: strings.email, prefixIcon: const Icon(LucideIcons.mail, size: 18)),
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
                            prefixIcon: const Icon(LucideIcons.lockKeyhole, size: 18),
                            suffixIcon: IconButton(
                              onPressed: () => setState(
                                () => _hidePassword = !_hidePassword,
                              ),
                              tooltip: _hidePassword
                                  ? strings.showPassword
                                  : strings.hidePassword,
                              icon: Icon(
                                _hidePassword
                                    ? LucideIcons.eye
                                    : LucideIcons.eyeOff,
                                size: 18,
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
                      DineAction(
                        onPressed: auth == null || offline || _busy
                            ? null
                            : () => _submit(auth),
                        label: _mode == _FormMode.reset ? strings.sendReset : title,
                      ),
                      if (_mode == _FormMode.signIn) ...[
                        OutlinedButton(
                          onPressed: auth == null || offline || _busy
                              ? null
                              : () => _run(
                                  () => signInWithGoogle(
                                    auth,
                                    () => ref.read(
                                      googleInitializationProvider.future,
                                    ),
                                  ),
                                ),
                          child: Text(strings.google),
                        ),
                        if (!_restaurant) TextButton(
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
                      ],
                    ],
                  ),
                ),
              ),
            )),
          );
          return SingleChildScrollView(
            child: ConstrainedBox(
              constraints: BoxConstraints(minHeight: constraints.maxHeight),
              child: compact
                  ? Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                      const SignInStory(compact: true), panel,
                    ])
                  : IntrinsicHeight(child: Row(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Expanded(flex: 9, child: SignInStory(compact: false)),
                        Expanded(flex: 11, child: panel),
                      ],
                    )),
            ),
          );
        }),
      ),
      ),
    );
  }

  Widget _audience(AppLocalizations strings) => DecoratedBox(
    decoration: BoxDecoration(color: const Color(0xfff0eee7), borderRadius: BorderRadius.circular(13)),
    child: Padding(
      padding: const EdgeInsets.all(5),
      child: Row(children: [
        for (final restaurant in [false, true])
          Expanded(child: TextButton.icon(
            style: TextButton.styleFrom(
              backgroundColor: _restaurant == restaurant ? Colors.white : Colors.transparent,
              foregroundColor: const Color(0xff285342),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(9)),
              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 12),
            ),
            onPressed: _busy ? null : () {
              setState(() {
                _restaurant = restaurant;
                _showForm = restaurant && _workRole != null;
              });
              _changeMode(_FormMode.signIn);
            },
            icon: Icon(restaurant ? LucideIcons.store : LucideIcons.users, size: 19),
            label: Text(restaurant ? strings.authRestaurant : strings.customerRole,maxLines: 1,overflow: TextOverflow.ellipsis,),
          )),
      ]),
    ),
  );

  Widget _roles(AppLocalizations strings) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text(strings.authChooseRole),
      const SizedBox(height: 12),
      Wrap(spacing: 8, runSpacing: 8, children: [
        for (final (label, icon) in [
          (strings.staffRole, LucideIcons.layoutGrid),
          (strings.kitchenRole, LucideIcons.chefHat),
          (strings.adminRole, LucideIcons.shield),
        ])
          ChoiceChip(
            avatar: Icon(icon, size: 18),
            label: Text(label),
            selected: _workRole == label,
            selectedColor: const Color(0xfff0f5ed),
            onSelected: _busy ? null : (_) {
              setState(() {
                _workRole = label;
                _showForm = true;
              });
              _changeMode(_FormMode.signIn);
            },
          ),
      ]),
      const SizedBox(height: 20),
    ],
  );

  Widget _welcome(AppLocalizations strings) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      const Center(child: Icon(LucideIcons.utensils, color: Color(0xffa76b35), size: 32)),
      const SizedBox(height: 12),
      Text(strings.authGuestTitle, textAlign: TextAlign.center, style: const TextStyle(
        fontFamily: 'Outfit', fontSize: 20, fontWeight: FontWeight.w600, color: Color(0xff284637),
      )),
      const SizedBox(height: 8),
      Text(strings.authGuestBody, textAlign: TextAlign.center),
      const SizedBox(height: 18),
      DineAction(label: strings.guest, icon: LucideIcons.arrowRight, onPressed: () => context.go('/menu')),
      const SizedBox(height: 16),
      Container(
        decoration: BoxDecoration(border: Border.all(color: const Color(0xffe1dccf)), borderRadius: BorderRadius.circular(12)),
        child: Column(children: [
          TextButton(onPressed: () => setState(() => _showForm = true), child: Text(strings.authMemberLogin)),
          TextButton(onPressed: () {
            setState(() => _showForm = true);
            _changeMode(_FormMode.signUp);
          }, child: Text(strings.signUp)),
        ]),
      ),
    ],
  );
}
