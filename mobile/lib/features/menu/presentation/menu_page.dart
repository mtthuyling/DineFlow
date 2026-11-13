import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/network.dart';
import '../../../core/status_view.dart';
import '../../../core/ui_errors.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/session.dart';
import '../data/menu_api.dart';

class MenuPage extends ConsumerStatefulWidget {
  const MenuPage({super.key});

  @override
  ConsumerState<MenuPage> createState() => _MenuPageState();
}

class _MenuPageState extends ConsumerState<MenuPage> {
  String? _branchId;
  String _search = '';
  int _page = 1;

  @override
  Widget build(BuildContext context) {
    final strings = AppLocalizations.of(context);
    final hasApi = ref.watch(apiProvider) != null;
    final offline = ref.watch(offlineProvider).asData?.value == true;
    final signedIn = ref.watch(identityProvider).asData?.value != null;
    return Scaffold(
      appBar: AppBar(
        title: Text(strings.menu),
        actions: [
          IconButton(
            icon: const Icon(Icons.account_circle_outlined),
            tooltip: signedIn ? strings.account : strings.signIn,
            onPressed: () => context.go(signedIn ? '/account' : '/login'),
          ),
        ],
      ),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 720),
            child: !hasApi
                ? StatusView(
                    icon: Icons.cloud_off_outlined,
                    message: strings.apiUnavailable,
                  )
                : offline
                ? StatusView(
                    icon: Icons.wifi_off,
                    message: strings.offline,
                    action: TextButton(
                      onPressed: () => ref.invalidate(offlineProvider),
                      child: Text(strings.retry),
                    ),
                  )
                : _branches(strings),
          ),
        ),
      ),
    );
  }

  Widget _branches(AppLocalizations strings) => ref
      .watch(branchesProvider)
      .when(
        loading: () => Center(
          child: CircularProgressIndicator(semanticsLabel: strings.loading),
        ),
        error: (error, _) =>
            _retry(strings, error, () => ref.invalidate(branchesProvider)),
        data: (branches) {
          if (branches.isEmpty) {
            return StatusView(
              icon: Icons.storefront_outlined,
              message: strings.noBranches,
            );
          }
          final branchId = branches.any((branch) => branch.id == _branchId)
              ? _branchId!
              : branches.first.id;
          final query = (branchId: branchId, page: _page, search: _search);
          return Column(
            children: [
              Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  children: [
                    InputDecorator(
                      decoration: InputDecoration(labelText: strings.branch),
                      child: DropdownButtonHideUnderline(
                        child: DropdownButton<String>(
                          value: branchId,
                          isExpanded: true,
                          items: branches
                              .map(
                                (branch) => DropdownMenuItem(
                                  value: branch.id,
                                  child: Text(branch.name),
                                ),
                              )
                              .toList(),
                          onChanged: (id) => setState(() {
                            _branchId = id;
                            _page = 1;
                          }),
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      decoration: InputDecoration(
                        labelText: strings.search,
                        prefixIcon: const Icon(Icons.search),
                      ),
                      textInputAction: TextInputAction.search,
                      onSubmitted: (value) => setState(() {
                        _search = value.trim();
                        _page = 1;
                      }),
                    ),
                  ],
                ),
              ),
              Expanded(child: _items(strings, query)),
            ],
          );
        },
      );

  Widget _items(AppLocalizations strings, MenuQuery query) => ref
      .watch(menuProvider(query))
      .when(
        loading: () => Center(
          child: CircularProgressIndicator(semanticsLabel: strings.loading),
        ),
        error: (error, _) =>
            _retry(strings, error, () => ref.invalidate(menuProvider(query))),
        data: (data) {
          if (data.items.isEmpty && _page == 1) {
            return StatusView(
              icon: Icons.menu_book_outlined,
              message: strings.noMenu,
            );
          }
          final numberFormat = MaterialLocalizations.of(context);
          return Column(
            children: [
              Expanded(
                child: ListView.builder(
                  key: ValueKey(query),
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  itemCount: data.items.length,
                  itemBuilder: (context, index) {
                    final item = data.items[index];
                    return Card(
                      child: ListTile(
                        title: Text(item.name),
                        subtitle: Text(
                          [
                            ?item.description,
                            '${numberFormat.formatDecimal(item.price)} ₫',
                          ].join('\n'),
                        ),
                      ),
                    );
                  },
                ),
              ),
              if (_page > 1 || _page < data.lastPage)
                OverflowBar(
                  alignment: MainAxisAlignment.center,
                  children: [
                    TextButton(
                      onPressed: _page > 1
                          ? () => setState(() => _page--)
                          : null,
                      child: Text(strings.previousPage),
                    ),
                    TextButton(
                      onPressed: _page < data.lastPage
                          ? () => setState(() => _page++)
                          : null,
                      child: Text(strings.nextPage),
                    ),
                  ],
                ),
            ],
          );
        },
      );

  Widget _retry(AppLocalizations strings, Object error, VoidCallback onRetry) =>
      StatusView(
        icon: Icons.error_outline,
        message: errorMessage(strings, error),
        action: TextButton(onPressed: onRetry, child: Text(strings.retry)),
      );
}
