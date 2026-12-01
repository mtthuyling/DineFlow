import 'package:flutter/material.dart';

typedef ProductTab = ({String label, IconData icon, int count});

class ProductNavigation extends StatelessWidget {
  const ProductNavigation({
    super.key,
    required this.tabs,
    required this.selected,
    required this.onSelect,
  });
  final List<ProductTab> tabs;
  final int selected;
  final ValueChanged<int> onSelect;

  @override
  Widget build(BuildContext context) => NavigationBar(
    selectedIndex: selected,
    onDestinationSelected: onSelect,
    destinations: [
      for (final tab in tabs)
        NavigationDestination(
          icon: Badge.count(
            count: tab.count,
            isLabelVisible: tab.count > 0,
            child: Icon(tab.icon),
          ),
          label: tab.label,
        ),
    ],
  );
}
