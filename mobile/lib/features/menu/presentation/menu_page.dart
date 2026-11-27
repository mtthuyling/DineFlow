import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../core/app_theme.dart';
import '../../../core/dine_widgets.dart';
import '../../../core/network.dart';
import '../../../core/firebase_services.dart';
import '../../../core/status_view.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/data/session.dart';
import '../../auth/presentation/role_selection_page.dart';
import '../data/cart.dart';
import '../data/cart_draft.dart';
import '../data/tracked_orders.dart';
import '../data/menu_api.dart';
import '../data/table_entry.dart';
import '../../../core/product_navigation.dart';
import '../data/customer_session.dart';
import '../data/restaurant_profile.dart';
import 'customer_session_pane.dart';
import 'customer_order_history.dart';
import 'dish_sheet.dart';
import 'order_quote_dialog.dart';
import 'order_tracking_sheet.dart';

class MenuPage extends ConsumerStatefulWidget {
  const MenuPage({super.key, this.view});
  final String? view;
  static const views = ['menu', 'orders', 'payment', 'support'];

  @override
  ConsumerState<MenuPage> createState() => _MenuPageState();
}

class _MenuPageState extends ConsumerState<MenuPage> {
  String? _branch;
  String? _category;
  String _query = '';
  int _page = 1;
  int _tab = 0;
  final _cart = <String, CartLine>{};

  String? _draftKey;
  Future<void> _restoring = Future.value();

  Future<void> _restore(String key, String branch) async {
    try {
      final lines = await ref.read(cartDraftsProvider).read(key);
      if (!mounted || _draftKey != key || lines.isEmpty) return;
      setState(() {
        _branch = branch;
        _cart.addAll(lines);
      });
    } catch (_) {
      // A local draft may be unavailable. The original table history stays on the server.
    }
  }

  Future<void> _saveDraft() async {
    final key = _draftKey;
    if (key != null) await ref.read(cartDraftsProvider).save(key, _cart.values);
  }

  Future<void> _saveEdits() async {
    try {
      await _saveDraft();
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'Giỏ hàng hiện chỉ được lưu trong lần mở ứng dụng này.',
            ),
          ),
        );
      }
    }
  }

  void _selectTab(int index) {
    final uri = GoRouterState.of(context).uri;
    context.go(
      uri
          .replace(
            queryParameters: {
              ...uri.queryParameters,
              'view': MenuPage.views[index],
            },
          )
          .toString(),
    );
  }

  @override
  void didUpdateWidget(MenuPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.view != widget.view) {
      _tab = MenuPage.views.indexOf(widget.view ?? 'menu').clamp(0, 3);
    }
  }

  @override
  void initState() {
    super.initState();
    _tab = MenuPage.views.indexOf(widget.view ?? 'menu').clamp(0, 3);
    FirebaseServices.event(
      'menu_open',
      parameters: {'layout': FirebaseServices.gridMenu ? 'grid' : 'list'},
    );
  }

  @override
  Widget build(BuildContext context) {
    final s = AppLocalizations.of(context);
    final uid = ref.watch(identityProvider).asData?.value?.uid;
    final signedIn = uid != null;
    final hasApi = ref.watch(apiProvider) != null;
    final offline = ref.watch(offlineProvider).asData?.value == true;
    final entry = ref.watch(tableEntryProvider);
    final participant = entry?.participantId;
    final draftKey = hasApi && uid != null && participant != null
        ? CartDrafts.key(
            ref.read(apiProvider)!.options.baseUrl,
            uid,
            participant,
          )
        : null;
    if (draftKey != _draftKey) {
      _cart.clear();
      _draftKey = draftKey;
      _restoring = draftKey == null
          ? Future.value()
          : _restore(draftKey, entry!.branch);
    }
    final saved =
        ref.watch(trackedOrdersProvider).asData?.value ?? <OrderTracking>[];
    final tracking = saved.firstOrNull;
    ref.listen(tableEntryProvider, (previous, current) {
      if (previous == current) return;
      setState(() {
        _branch = current?.branch;
        _category = null;
        _page = 1;
        _cart.clear();
      });
    });
    final profile = hasApi
        ? ref.watch(restaurantProfileProvider).asData?.value
        : null;
    final orders = entry == null
        ? null
        : ref.watch(customerSessionProvider).asData?.value?['orders'] as List?;
    return Scaffold(
      appBar: AppBar(
        toolbarHeight: 64,
        title: DineBrand(title: profile?['name'] as String? ?? 'DineFlow'),
        leading: profile?['logo_url'] == null
            ? null
            : Padding(
                padding: const EdgeInsets.all(8),
                child: Image.network(
                  profile!['logo_url'] as String,
                  fit: BoxFit.contain,
                  errorBuilder: (_, _, _) => const Icon(Icons.storefront),
                ),
              ),
        actions: [
          const RoleSwitcher(),
          if (signedIn && hasApi)
            IconButton(
              tooltip: Localizations.localeOf(context).languageCode == 'en' ? 'My order history' : 'Lịch sử đơn của tôi',
              icon: const Icon(Icons.history),
              onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const CustomerOrderHistory())),
            ),
          if (tracking != null)
            IconButton(
              tooltip: s.trackOrder,
              icon: const Icon(LucideIcons.receipt),
              onPressed: () => _openTracking(tracking, saved),
            ),
          IconButton(
            tooltip: signedIn ? s.account : s.signIn,
            icon: const Icon(LucideIcons.userRound),
            onPressed: () => context.push(signedIn ? '/account' : '/login'),
          ),
        ],
      ),
      body: SafeArea(
        child: _tab != 0
            ? CustomerSessionPane(tab: _tab)
            : !hasApi || offline
            ? Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      s.menu,
                      style: Theme.of(context).textTheme.headlineMedium,
                    ),
                    StatusView(
                      icon: LucideIcons.wifiOff,
                      message: hasApi ? s.offline : s.apiUnavailable,
                    ),
                  ],
                ),
              )
            : ref
                  .watch(branchesProvider)
                  .when(
                    loading: () =>
                        const Center(child: CircularProgressIndicator()),
                    error: (error, _) => requestFailed(
                      context,
                      error,
                      () => ref.invalidate(branchesProvider),
                    ),
                    data: (branches) => branches.isEmpty
                        ? StatusView(
                            icon: LucideIcons.store,
                            message: s.noBranches,
                          )
                        : _selectCatalog(branches, entry),
                  ),
      ),
      bottomNavigationBar: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (_tab == 0 && _cart.isNotEmpty && hasApi && !offline)
            Material(
              elevation: 8,
              color: Theme.of(context).colorScheme.surface,
              child: SafeArea(
                top: false,
                minimum: const EdgeInsets.fromLTRB(16, 8, 16, 8),
                child: Row(
                  children: [
                    Expanded(
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        alignment: Alignment.centerLeft,
                        child: Text(
                          money(
                            context,
                            _cart.values.fold(
                              0,
                              (sum, line) =>
                                  sum + line.unitPrice * line.quantity,
                            ),
                          ),
                          style: Theme.of(context).textTheme.titleLarge,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Flexible(
                      flex: 2,
                      child: DineAction(
                        label:
                            '${s.cart} · ${_cart.values.fold(0, (sum, line) => sum + line.quantity)}',
                        icon: LucideIcons.shoppingBag,
                        onPressed: () => _review(_branch!),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ProductNavigation(
            selected: _tab,
            onSelect: _selectTab,
            tabs: [
              (label: 'Menu', icon: Icons.restaurant_menu, count: 0),
              (
                label: 'Đơn của bàn',
                icon: Icons.receipt_long_outlined,
                count:
                    orders
                        ?.where(
                          (o) => !{
                            'served',
                            'cancelled',
                            'paid',
                          }.contains(o['status']),
                        )
                        .length ??
                    0,
              ),
              (
                label: 'Thanh toán',
                icon: Icons.account_balance_wallet_outlined,
                count: 0,
              ),
              (label: 'Hỗ trợ', icon: Icons.room_service_outlined, count: 0),
            ],
          ),
        ],
      ),
    );
  }

  Future<void> _openTracking(
    OrderTracking current,
    List<OrderTracking> saved,
  ) async {
    if (saved.length < 2) {
      showOrderTracking(context, current);
      return;
    }
    final s = AppLocalizations.of(context);
    final selected = await showModalBottomSheet<OrderTracking>(
      context: context,
      useSafeArea: true,
      showDragHandle: true,
      builder: (context) => ListView(
        shrinkWrap: true,
        padding: const EdgeInsets.all(16),
        children: [
          Text(s.trackOrder, style: Theme.of(context).textTheme.titleLarge),
          for (final tracking in saved)
            ListTile(
              title: Text(tracking.id),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => Navigator.pop(context, tracking),
            ),
        ],
      ),
    );
    if (mounted && selected != null) showOrderTracking(context, selected);
  }

  Widget _selectCatalog(List<Branch> branches, TableEntry? entry) {
    if (entry == null) {
      return _catalog(
        branches,
        branches.where((branch) => branch.id == _branch).firstOrNull ??
            branches.first,
      );
    }
    final s = AppLocalizations.of(context);
    final source = tableEntryDetailsProvider(entry);
    final branch = branches
        .where((branch) => branch.id == entry.branch)
        .firstOrNull;
    Widget unavailable() => StatusView(
      icon: LucideIcons.qrCode,
      message: s.invalidTableLink,
      action: TextButton(
        onPressed: () => ref.read(tableEntryProvider.notifier).select(null),
        child: Text(s.menu),
      ),
    );
    return ref
        .watch(source)
        .when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (error, _) =>
              error is DioException &&
                  [401, 404].contains(error.response?.statusCode)
              ? unavailable()
              : requestFailed(context, error, () => ref.invalidate(source)),
          data: (table) => branch == null
              ? unavailable()
              : _catalog(branches, branch, table: table),
        );
  }

  Widget _catalog(List<Branch> branches, Branch branch, {String? table}) {
    final s = AppLocalizations.of(context);
    final categories = categoriesProvider(branch.id);
    final menu = menuProvider((
      branchId: branch.id,
      page: _page,
      search: _query,
      category: _category,
    ));
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 1180),
        child: CustomScrollView(
          slivers: [
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: dineOrangeLight,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: dineBorder),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            table == null ? s.menu : s.tableMenuTitle,
                            style:
                                (table == null
                                        ? Theme.of(context)
                                              .textTheme
                                              .headlineMedium
                                        : Theme.of(context)
                                              .textTheme
                                              .titleLarge)
                                    ?.copyWith(color: dineInk),
                          ),
                          if (table != null)
                            Padding(
                              padding: const EdgeInsets.only(top: 8),
                              child: DinePill(
                                '${branch.name} · $table',
                                background: dineBorder,
                                color: dineOrangeEnd,
                              ),
                            )
                          else
                            DropdownButton<String>(
                              value: branch.id,
                              isExpanded: true,
                              dropdownColor: Colors.white,
                              style: const TextStyle(
                                color: dineInk,
                                fontFamily: 'Plus Jakarta Sans',
                              ),
                              iconEnabledColor: dineInk,
                              items: [
                                for (final entry in branches)
                                  DropdownMenuItem(
                                    value: entry.id,
                                    child: Text(
                                      entry.name,
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                  ),
                              ],
                              onChanged: (id) async {
                                if (id == null || id == branch.id) return;
                                if (_cart.isNotEmpty) {
                                  final clear = await showDialog<bool>(
                                    context: context,
                                    builder: (d) => AlertDialog(
                                      title: const Text(
                                        'Đổi chi nhánh và bỏ giỏ hàng?',
                                      ),
                                      actions: [
                                        TextButton(
                                          onPressed: () =>
                                              Navigator.pop(d, false),
                                          child: const Text('Giữ giỏ hàng'),
                                        ),
                                        FilledButton(
                                          onPressed: () =>
                                              Navigator.pop(d, true),
                                          child: const Text('Đổi chi nhánh'),
                                        ),
                                      ],
                                    ),
                                  );
                                  if (clear != true || !mounted) return;
                                }
                                setState(() {
                                  _branch = id;
                                  _category = null;
                                  _page = 1;
                                  _cart.clear();
                                });
                              },
                            ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      textInputAction: TextInputAction.search,
                      maxLength: 100,
                      decoration: InputDecoration(
                        labelText: s.search,
                        counterText: '',
                        prefixIcon: const Icon(LucideIcons.search),
                      ),
                      onSubmitted: (text) => setState(() {
                        _query = text.trim();
                        _page = 1;
                      }),
                    ),
                    if (ref.watch(categories).hasError)
                      TextButton(
                        onPressed: () => ref.invalidate(categories),
                        child: Text(s.retryCategories),
                      )
                    else
                      SingleChildScrollView(
                        scrollDirection: Axis.horizontal,
                        child: Row(
                          children: [
                            _categoryChip(s.allCategories, null),
                            for (final entry
                                in ref.watch(categories).asData?.value ??
                                    <MenuCategory>[])
                              _categoryChip(entry.name, entry.id),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            ),
            ...ref
                .watch(menu)
                .when(
                  loading: () => [
                    const SliverFillRemaining(
                      hasScrollBody: false,
                      child: Center(child: CircularProgressIndicator()),
                    ),
                  ],
                  error: (error, _) => [
                    SliverToBoxAdapter(
                      child: requestFailed(
                        context,
                        error,
                        () => ref.invalidate(menu),
                      ),
                    ),
                  ],
                  data: (data) => [
                    if (data.items.isEmpty)
                      SliverToBoxAdapter(
                        child: StatusView(
                          icon: LucideIcons.utensils,
                          message: s.noMenu,
                        ),
                      )
                    else
                      SliverPadding(
                        padding: const EdgeInsets.symmetric(horizontal: 16),
                        sliver: SliverLayoutBuilder(
                          builder: (context, constraints) {
                            final width = constraints.crossAxisExtent;
                            if (width < 480 && !FirebaseServices.gridMenu) {
                              return SliverList.builder(
                                itemCount: data.items.length,
                                itemBuilder: (context, index) {
                                  final item = data.items[index];
                                  return Padding(
                                    padding: const EdgeInsets.only(bottom: 12),
                                    child: _DishListTile(
                                      item: item,
                                      visual: data.visuals[item.id],
                                      open: () => _add(
                                        branch.id,
                                        item,
                                        data.visuals[item.id]?.image,
                                      ),
                                    ),
                                  );
                                },
                              );
                            }
                            final columns = width >= 1000
                                ? 4
                                : width >= 730
                                ? 3
                                : width >= 480
                                ? 2
                                : 1;
                            return SliverGrid.builder(
                              gridDelegate:
                                  SliverGridDelegateWithFixedCrossAxisCount(
                                    crossAxisCount: columns,
                                    mainAxisExtent:
                                        316 +
                                        (MediaQuery.textScalerOf(context)
                                                        .scale(16) -
                                                    16)
                                                .clamp(0, 34) *
                                            4,
                                    crossAxisSpacing: 12,
                                    mainAxisSpacing: 12,
                                  ),
                              itemCount: data.items.length,
                              itemBuilder: (context, index) {
                                final item = data.items[index];
                                return _DishCard(
                                  item: item,
                                  visual: data.visuals[item.id],
                                  open: () => _add(
                                    branch.id,
                                    item,
                                    data.visuals[item.id]?.image,
                                  ),
                                );
                              },
                            );
                          },
                        ),
                      ),
                    SliverToBoxAdapter(
                      child: PageControls(
                        page: _page,
                        lastPage: data.lastPage,
                        change: (page) => setState(() => _page = page),
                      ),
                    ),
                    const SliverToBoxAdapter(child: SizedBox(height: 16)),
                  ],
                ),
          ],
        ),
      ),
    );
  }

  Widget _categoryChip(String label, String? id) => Padding(
    padding: const EdgeInsets.only(right: 8, top: 8),
    child: ChoiceChip(
      label: Text(label),
      selectedColor: dineOrangeLight,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(99)),
      side: BorderSide(color: _category == id ? dineOrange : dineBorder),
      labelStyle: _category == id
          ? const TextStyle(color: dineOrangeEnd, fontWeight: FontWeight.bold)
          : null,
      selected: _category == id,
      onSelected: (_) => setState(() {
        _category = id;
        _page = 1;
      }),
    ),
  );

  Future<void> _add(String branch, MenuItem item, String? image) async {
    final scope = _draftKey;
    await _restoring;
    if (!mounted || _draftKey != scope) return;
    final line = await showModalBottomSheet<CartLine>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      useSafeArea: true,
      builder: (_) => DishSheet(branch: branch, item: item, image: image),
    );
    if (!mounted || _draftKey != scope || line == null) return;
    final existing = _cart[line.key];
    final quantity = (existing?.quantity ?? 0) + line.quantity;
    if (quantity > 20 || (existing == null && _cart.length >= 30)) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(AppLocalizations.of(context).cartLimit)),
      );
      return;
    }
    setState(() {
      _branch = branch;
      _cart[line.key] = line.withQuantity(quantity);
    });
    await _saveEdits();
  }

  Future<void> _review(String branch) async {
    final entry = ref.read(tableEntryProvider);
    final items = await showDialog<Map<String, CartLine>>(
      context: context,
      barrierDismissible: false,
      builder: (_) => OrderQuoteDialog(
        branch: branch,
        sessionCode: entry?.branch == branch ? entry!.code : null,
        items: _cart,
        onPlaced: (tracking) async {
          FirebaseServices.event('order_placed');
          ref.read(trackedOrdersProvider.notifier).remember(tracking);
          ref.invalidate(customerSessionProvider);
          if (mounted) {
            setState(() {
              _tab = 1;
              _cart.clear();
            });
            await _saveDraft();
          }
        },
      ),
    );
    if (!mounted || items == null) return;
    setState(
      () => _cart
        ..clear()
        ..addAll(items),
    );
    if (_tab == 1 && widget.view != 'orders') _selectTab(1);
    await _saveEdits();
  }
}

class _DishListTile extends StatelessWidget {
  const _DishListTile({
    required this.item,
    required this.visual,
    required this.open,
  });
  final MenuItem item;
  final MenuVisual? visual;
  final VoidCallback open;

  @override
  Widget build(BuildContext context) {
    final s = AppLocalizations.of(context);
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: open,
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(12),
                child: SizedBox(
                  width: 86,
                  height: 100,
                  child: ColoredBox(
                    color: dineOrangeLight,
                    child: visual?.image == null
                        ? const Icon(LucideIcons.utensils, color: dineOrangeEnd)
                        : Image.network(
                            visual!.image!,
                            fit: BoxFit.cover,
                            errorBuilder: (_, _, _) => const Icon(
                              LucideIcons.utensils,
                              color: dineOrangeEnd,
                            ),
                          ),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      item.name,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.titleMedium
                          ?.copyWith(fontWeight: FontWeight.w700),
                    ),
                    if (item.description != null)
                      Text(
                        item.description!,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    const SizedBox(height: 8),
                    Text(
                      money(context, item.price),
                      style: const TextStyle(
                        color: dineOrangeEnd,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    Align(
                      alignment: Alignment.centerRight,
                      child: DineAction(
                        label: s.addDish,
                        icon: LucideIcons.plus,
                        onPressed: open,
                        pill: true,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _DishCard extends StatelessWidget {
  const _DishCard({
    required this.item,
    required this.visual,
    required this.open,
  });
  final MenuItem item;
  final MenuVisual? visual;
  final VoidCallback open;

  @override
  Widget build(BuildContext context) {
    final s = AppLocalizations.of(context);
    const placeholder = Center(
      child: Icon(LucideIcons.utensils, color: dineOrangeEnd, size: 42),
    );
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: open,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SizedBox(
              height: 170,
              child: ColoredBox(
                color: dineOrangeLight,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    if (visual?.image case final image?)
                      Image.network(
                        image,
                        fit: BoxFit.cover,
                        errorBuilder: (_, _, _) => placeholder,
                      )
                    else
                      placeholder,
                    if (visual?.bestSeller == true || visual?.isNew == true)
                      Positioned(
                        top: 10,
                        left: 10,
                        child: DinePill(
                          visual?.bestSeller == true ? s.bestSeller : s.newDish,
                        ),
                      ),
                  ],
                ),
              ),
            ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(12, 8, 12, 8),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      item.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                    if (item.description case final description?)
                      Text(
                        description,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                      ),
                    const Spacer(),
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            money(context, item.price),
                            style: Theme.of(context).textTheme.titleMedium
                                ?.copyWith(color: dineOrangeEnd),
                          ),
                        ),
                        DineAction(
                          label: s.addDish,
                          icon: LucideIcons.plus,
                          onPressed: open,
                          pill: true,
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
