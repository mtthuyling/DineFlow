import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/authorized_api.dart';
import '../../../core/dine_widgets.dart';
import '../../../core/ui_errors.dart';
import '../../../l10n/app_localizations.dart';
import '../../menu/data/restaurant_profile.dart';

class RestaurantProfileForm extends ConsumerWidget {
  const RestaurantProfileForm({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) => ref
      .watch(restaurantProfileProvider)
      .when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) => requestFailed(
          context,
          error,
          () => ref.invalidate(restaurantProfileProvider),
        ),
        data: (row) => _BrandForm(row: row),
      );
}

class _BrandForm extends ConsumerStatefulWidget {
  const _BrandForm({required this.row});
  final Json row;
  @override
  ConsumerState<_BrandForm> createState() => _BrandFormState();
}

class _BrandFormState extends ConsumerState<_BrandForm> {
  late final name = TextEditingController(text: widget.row['name'] as String);
  late final logo = TextEditingController(
    text: widget.row['logo_url'] as String?,
  );
  bool busy = false;
  @override
  void dispose() {
    name.dispose();
    logo.dispose();
    super.dispose();
  }

  Future<void> save() async {
    if (busy || name.text.trim().isEmpty) return;
    setState(() => busy = true);
    try {
      await ref
          .read(authorizedApiProvider)
          .request(
            'PUT',
            'admin/restaurant',
            data: {
              'name': name.text.trim(),
              'logo_url': logo.text.trim().isEmpty ? null : logo.text.trim(),
            },
          );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Đã lưu thông tin nhà hàng')),
        );
        ref.invalidate(restaurantProfileProvider);
      }
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(errorMessage(AppLocalizations.of(context), error)),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => ListView(
    padding: const EdgeInsets.all(20),
    children: [
      Text('Thông tin nhà hàng', style: Theme.of(context).textTheme.titleLarge),
      const SizedBox(height: 16),
      TextField(
        controller: name,
        maxLength: 120,
        decoration: const InputDecoration(labelText: 'Tên nhà hàng'),
      ),
      TextField(
        controller: logo,
        maxLength: 500,
        keyboardType: TextInputType.url,
        decoration: const InputDecoration(labelText: 'Địa chỉ ảnh logo HTTPS'),
      ),
      FilledButton(
        onPressed: busy ? null : save,
        child: const Text('Lưu thông tin'),
      ),
    ],
  );
}
