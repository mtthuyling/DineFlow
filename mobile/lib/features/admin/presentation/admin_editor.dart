import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/app_theme.dart';
import '../../../core/authorized_api.dart';
import '../../../core/ui_errors.dart';
import '../../../l10n/app_localizations.dart';

enum FieldKind { text, integer, flag, choice, multiple }

class AdminField {
  const AdminField(
    this.key,
    this.label, {
    this.kind = FieldKind.text,
    this.required = false,
    this.choices = const {},
    this.nullable = false,
  });
  final String key;
  final String label;
  final FieldKind kind;
  final bool required;
  final bool nullable;
  final Map<String, String> choices;
}

Future<bool> editAdminRecord(
  BuildContext context, {
  required String title,
  required String method,
  required String path,
  required List<AdminField> fields,
  Json initial = const {},
}) async {
  return await showDialog<bool>(
        context: context,
        barrierDismissible: false,
        builder: (_) => _AdminEditor(
          title: title,
          method: method,
          path: path,
          fields: fields,
          initial: initial,
        ),
      ) ??
      false;
}

class _AdminEditor extends ConsumerStatefulWidget {
  const _AdminEditor({
    required this.title,
    required this.method,
    required this.path,
    required this.fields,
    required this.initial,
  });
  final String title;
  final String method;
  final String path;
  final List<AdminField> fields;
  final Json initial;

  @override
  ConsumerState<_AdminEditor> createState() => _AdminEditorState();
}

class _AdminEditorState extends ConsumerState<_AdminEditor> {
  final _form = GlobalKey<FormState>();
  final _controllers = <String, TextEditingController>{};
  late final _draft = Json.of(widget.initial);
  bool _busy = false;
  String? _feedback;

  @override
  void dispose() {
    for (final controller in _controllers.values) {
      controller.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    if (_busy || !_form.currentState!.validate()) return;
    _form.currentState!.save();
    final s = AppLocalizations.of(context);
    setState(() {
      _busy = true;
      _feedback = null;
    });
    try {
      await ref
          .read(authorizedApiProvider)
          .request(
            widget.method,
            widget.path,
            data: {
              for (final field in widget.fields)
                if (_draft.containsKey(field.key)) field.key: _draft[field.key],
            },
          );
      if (mounted) Navigator.pop(context, true);
    } catch (error) {
      if (mounted) setState(() => _feedback = errorMessage(s, error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppLocalizations.of(context);
    return PopScope(
      canPop: !_busy,
      child: AlertDialog(
        scrollable: true,
        title: Text(widget.title),
        content: SizedBox(
          width: 470,
          child: Form(
            key: _form,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                for (final field in widget.fields)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: _field(s, field),
                  ),
                if (_busy) const LinearProgressIndicator(),
                if (_feedback case final message?)
                  Semantics(liveRegion: true, child: Text(message)),
              ],
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: _busy ? null : () => Navigator.pop(context, false),
            child: Text(s.cancel),
          ),
          DineAction(label: s.save, onPressed: _busy ? null : _save),
        ],
      ),
    );
  }

  Widget _field(AppLocalizations s, AdminField field) {
    final value = _draft[field.key];
    switch (field.kind) {
      case FieldKind.flag:
        return SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(field.label),
          value: value == true || value == 1 || value == '1',
          onChanged: _busy
              ? null
              : (selected) => setState(() => _draft[field.key] = selected),
        );
      case FieldKind.choice:
        return DropdownButtonFormField<String>(
          initialValue: field.choices.containsKey(value)
              ? value as String
              : null,
          isExpanded: true,
          decoration: InputDecoration(labelText: field.label),
          items: [
            for (final entry in field.choices.entries)
              DropdownMenuItem(
                value: entry.key,
                child: Text(entry.value, overflow: TextOverflow.ellipsis),
              ),
          ],
          onChanged: _busy
              ? null
              : (selected) => setState(() => _draft[field.key] = selected),
          validator: (selected) =>
              field.required && selected == null ? s.requiredField : null,
        );
      case FieldKind.multiple:
        final chosen = (value as List? ?? []).cast<String>().toSet();
        return FormField<List<String>>(
          initialValue: chosen.toList(),
          validator: (_) =>
              field.required && (_draft[field.key] as List? ?? []).isEmpty
              ? s.requiredField
              : null,
          builder: (state) => InputDecorator(
            decoration: InputDecoration(
              labelText: field.label,
              errorText: state.errorText,
            ),
            child: Wrap(
              spacing: 6,
              children: [
                for (final entry in field.choices.entries)
                  FilterChip(
                    label: Text(entry.value),
                    selected: chosen.contains(entry.key),
                    onSelected: _busy
                        ? null
                        : (selected) {
                            final next = {...chosen};
                            if (selected) {
                              next.add(entry.key);
                            } else {
                              next.remove(entry.key);
                            }
                            state.didChange(next.toList());
                            setState(() => _draft[field.key] = next.toList());
                          },
                  ),
              ],
            ),
          ),
        );
      case FieldKind.text:
      case FieldKind.integer:
        final controller = _controllers.putIfAbsent(
          field.key,
          () => TextEditingController(text: value?.toString()),
        );
        return TextFormField(
          controller: controller,
          enabled: !_busy,
          keyboardType: field.kind == FieldKind.integer
              ? TextInputType.number
              : TextInputType.text,
          decoration: InputDecoration(labelText: field.label),
          validator: (input) {
            final text = input?.trim() ?? '';
            if (text.isEmpty) return field.required ? s.requiredField : null;
            if (field.kind == FieldKind.integer &&
                (int.tryParse(text) ?? -1) < 0) {
              return s.invalidInput;
            }
            return null;
          },
          onSaved: (input) {
            final text = input?.trim() ?? '';
            if (text.isEmpty) {
              if (field.nullable) {
                _draft[field.key] = null;
              } else {
                _draft.remove(field.key);
              }
            } else {
              _draft[field.key] = field.kind == FieldKind.integer
                  ? int.parse(text)
                  : text;
            }
          },
        );
    }
  }
}
