import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/app_theme.dart';
import '../../../core/dine_widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../data/cart.dart';
import '../data/menu_api.dart';

class DishSheet extends ConsumerStatefulWidget {
  const DishSheet({
    super.key,
    required this.branch,
    required this.item,
    this.image,
  });
  final String? image;
  final String branch;
  final MenuItem item;

  @override
  ConsumerState<DishSheet> createState() => _DishSheetState();
}

class _DishSheetState extends ConsumerState<DishSheet> {
  int _quantity = 1;
  int? _size;
  final _toppings = <int>{};
  final _removed = <int>{};
  final _note = TextEditingController();

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final s = AppLocalizations.of(context);
    final provider = dishDetailsProvider((
      branch: widget.branch,
      item: widget.item.id,
    ));
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.only(
          bottom: MediaQuery.viewInsetsOf(context).bottom,
        ),
        child: ref
            .watch(provider)
            .when(
              loading: () => const Padding(
                padding: EdgeInsets.all(28),
                child: CircularProgressIndicator(),
              ),
              error: (error, _) => Padding(
                padding: const EdgeInsets.all(24),
                child: requestFailed(
                  context,
                  error,
                  () => ref.invalidate(provider),
                ),
              ),
              data: (details) {
                final selected =
                    details.sizes
                        .where((option) => option.id == _size)
                        .firstOrNull ??
                    details.sizes.firstOrNull;
                final item = (
                  id: widget.item.id,
                  name: widget.item.name,
                  price: details.price,
                  description: widget.item.description,
                );
                final line = CartLine(
                  item,
                  _quantity,
                  size: selected,
                  toppings: details.toppings
                      .where((option) => _toppings.contains(option.id))
                      .toList(),
                  removed: details.ingredients
                      .where((option) => _removed.contains(option.id))
                      .toList(),
                  note: _note.text.trim(),
                );
                return SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(20, 8, 20, 20),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      if (widget.image case final photo?)
                        ClipRRect(
                          borderRadius: BorderRadius.circular(16),
                          child: Image.network(
                            photo,
                            height: 180,
                            fit: BoxFit.cover,
                            errorBuilder: (_, _, _) => const SizedBox.shrink(),
                          ),
                        ),
                      Text(
                        item.name,
                        style: Theme.of(context).textTheme.headlineMedium,
                      ),
                      if (item.description case final description?)
                        Text(description),
                      if (details.sizes.isNotEmpty) ...[
                        const SizedBox(height: 16),
                        Text(
                          s.dishSize,
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                        Wrap(
                          spacing: 8,
                          children: [
                            for (final option in details.sizes)
                              ChoiceChip(
                                label: Text(
                                  '${option.name} · +${money(context, option.price)}',
                                ),
                                selected: option.id == selected?.id,
                                onSelected: (_) =>
                                    setState(() => _size = option.id),
                              ),
                          ],
                        ),
                      ],
                      if (details.toppings.isNotEmpty) ...[
                        const SizedBox(height: 16),
                        Text(
                          s.dishToppings,
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                        _options(details.toppings, _toppings, priced: true),
                      ],
                      if (details.ingredients.isNotEmpty) ...[
                        const SizedBox(height: 16),
                        Text(
                          s.dishRemove,
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                        _options(details.ingredients, _removed),
                      ],
                      const SizedBox(height: 14),
                      TextField(
                        controller: _note,
                        maxLength: 300,
                        onChanged: (_) => setState(() {}),
                        decoration: InputDecoration(labelText: s.dishNote),
                      ),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          IconButton(
                            tooltip: s.removeItem,
                            onPressed: _quantity > 1
                                ? () => setState(() => _quantity--)
                                : null,
                            icon: const Icon(Icons.remove),
                          ),
                          Text('$_quantity'),
                          IconButton(
                            tooltip: s.addToCart,
                            onPressed: _quantity < 20
                                ? () => setState(() => _quantity++)
                                : null,
                            icon: const Icon(Icons.add),
                          ),
                        ],
                      ),
                      DineAction(
                        label:
                            '${s.addToCart} · ${money(context, line.unitPrice * _quantity)}',
                        onPressed: () => Navigator.pop(context, line),
                      ),
                    ],
                  ),
                );
              },
            ),
      ),
    );
  }

  Widget _options(
    List<DishOption> options,
    Set<int> selected, {
    bool priced = false,
  }) => Wrap(
    spacing: 8,
    children: [
      for (final option in options)
        FilterChip(
          label: Text(
            priced
                ? '${option.name} · +${money(context, option.price)}'
                : option.name,
          ),
          selected: selected.contains(option.id),
          onSelected: (checked) => setState(() {
            if (!checked) {
              selected.remove(option.id);
            } else if (selected.length < 20) {
              selected.add(option.id);
            }
          }),
        ),
    ],
  );
}
