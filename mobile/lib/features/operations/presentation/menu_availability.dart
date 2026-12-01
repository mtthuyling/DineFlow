import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/authorized_api.dart';
import '../../../core/dine_widgets.dart';
import '../../../core/ui_errors.dart';
import '../../../l10n/app_localizations.dart';
import '../../menu/data/menu_api.dart';

final kitchenMenuProvider = FutureProvider.autoDispose
    .family<ApiPage<Json>, ({String branch, String search, int page})>(
      (ref, query) async => readPage(
        await ref
            .watch(authorizedApiProvider)
            .request(
              'GET',
              'branches/${pathId(query.branch)}/kitchen/availability',
              query: {'page': query.page, 'search': query.search},
            ),
      ),
    );

class MenuAvailability extends ConsumerStatefulWidget {
  const MenuAvailability({super.key, required this.branch});
  final String branch;
  @override
  ConsumerState<MenuAvailability> createState() => _MenuAvailabilityState();
}

class _MenuAvailabilityState extends ConsumerState<MenuAvailability> {
  String _search = '';
  int _page = 1;
  String? _busy;
  String? _error;

  @override
  Widget build(BuildContext context) {
    final en = Localizations.localeOf(context).languageCode == 'en';
    final source = kitchenMenuProvider((
      branch: widget.branch,
      search: _search,
      page: _page,
    ));
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.all(16),
          child: TextField(
            enabled: _busy == null,
            decoration: InputDecoration(
              labelText: en ? 'Find a dish' : 'Tìm món ăn',
              prefixIcon: const Icon(Icons.search),
            ),
            onSubmitted: (value) => setState(() {
              _search = value.trim();
              _page = 1;
            }),
          ),
        ),
        if (_error != null)
          Padding(
            padding: const EdgeInsets.all(16),
            child: Semantics(liveRegion: true, child: Text(_error!)),
          ),
        Expanded(
          child: ref
              .watch(source)
              .when(
                loading: () => const Center(child: CircularProgressIndicator()),
                error: (error, _) =>
                    requestFailed(context, error, () => ref.invalidate(source)),
                data: (data) => ListView(
                  children: [
                    if (data.rows.isEmpty)
                      Padding(
                        padding: const EdgeInsets.all(24),
                        child: Text(
                          en ? 'No dishes found.' : 'Không tìm thấy món ăn.',
                        ),
                      ),
                    for (final item in data.rows)
                      SwitchListTile(
                        title: Text(item['name'] as String),
                        subtitle: Text(
                          item['can_sell'] != true
                              ? (en
                                    ? 'Disabled by restaurant management'
                                    : 'Nhà hàng đang ngừng bán món hoặc danh mục này')
                              : item['is_available'] == true
                              ? (en
                                    ? 'Available at this branch'
                                    : 'Đang bán tại chi nhánh')
                              : (en
                                    ? 'Temporarily sold out'
                                    : 'Tạm hết tại chi nhánh'),
                        ),
                        value: item['is_available'] == true,
                        secondary: _busy == item['id']
                            ? const SizedBox(
                                width: 20,
                                height: 20,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                ),
                              )
                            : const Icon(Icons.restaurant_menu),
                        onChanged: _busy != null || item['can_sell'] != true
                            ? null
                            : (value) => _update(item, value, en),
                      ),
                    PageControls(
                      page: _page,
                      lastPage: data.lastPage,
                      change: (page) {
                        if (_busy == null) setState(() => _page = page);
                      },
                    ),
                  ],
                ),
              ),
        ),
      ],
    );
  }

  Future<void> _update(Json item, bool value, bool en) async {
    final accepted = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(
          value
              ? (en ? 'Resume selling?' : 'Mở bán lại?')
              : (en ? 'Mark as sold out?' : 'Báo tạm hết món?'),
        ),
        content: Text(
          '${item['name']}\n${en ? 'This change applies only to this branch.' : 'Thay đổi chỉ áp dụng tại chi nhánh đang chọn.'}',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text(en ? 'Cancel' : 'Hủy'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: Text(en ? 'Confirm' : 'Xác nhận'),
          ),
        ],
      ),
    );
    if (!mounted || accepted != true) return;
    setState(() {
      _busy = item['id'] as String;
      _error = null;
    });
    try {
      await ref
          .read(authorizedApiProvider)
          .request(
            'PATCH',
            'branches/${pathId(widget.branch)}/kitchen/availability/${pathId(item['id'])}',
            data: {'is_available': value},
          );
      if (mounted) {
        ref.invalidate(kitchenMenuProvider);
        ref.invalidate(menuProvider);
        ref.invalidate(categoriesProvider);
      }
    } catch (error) {
      if (mounted) {
        setState(
          () => _error = errorMessage(AppLocalizations.of(context), error),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }
}
