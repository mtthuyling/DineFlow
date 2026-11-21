import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../l10n/app_localizations.dart';
import 'app_theme.dart';
import 'status_view.dart';
import 'ui_errors.dart';

class DineBrand extends StatelessWidget {
  const DineBrand({super.key, required this.title});

  final String title;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Container(
        width: 38,
        height: 38,
        decoration: BoxDecoration(
          gradient: dineGradient,
          borderRadius: BorderRadius.circular(10),
          boxShadow: const [
            BoxShadow(
              color: Color(0x59f97316),
              offset: Offset(0, 3),
              blurRadius: 10,
            ),
          ],
        ),
        child: const Icon(LucideIcons.utensils, size: 20, color: Colors.white),
      ),
      const SizedBox(width: 10),
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text.rich(
              const TextSpan(
                text: 'Dine',
                children: [
                  TextSpan(
                    text: 'Flow',
                    style: TextStyle(color: dineOrange),
                  ),
                ],
              ),
              semanticsLabel: 'DineFlow',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontFamily: 'Plus Jakarta Sans',
                fontSize: 20,
                fontWeight: FontWeight.w800,
                letterSpacing: -.4,
                color: Theme.of(context).colorScheme.onSurface,
              ),
            ),
            if (title != 'DineFlow')
              Text(
                title,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: Theme.of(context).textTheme.labelSmall,
              ),
          ],
        ),
      ),
    ],
  );
}

class DinePill extends StatelessWidget {
  const DinePill(
    this.label, {
    super.key,
    this.color = dineGreen,
    this.background = const Color(0xffd1fae5),
  });
  final String label;
  final Color color;
  final Color background;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      color: background,
      borderRadius: BorderRadius.circular(99),
    ),
    child: Padding(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      child: Text(
        label,
        style: TextStyle(color: color, fontWeight: FontWeight.w700),
      ),
    ),
  );
}

Widget requestFailed(BuildContext context, Object error, VoidCallback retry) {
  final s = AppLocalizations.of(context);
  return StatusView(
    icon: LucideIcons.circleAlert,
    message: errorMessage(s, error),
    action: TextButton(onPressed: retry, child: Text(s.retry)),
  );
}

String money(BuildContext context, int value) =>
    '${MaterialLocalizations.of(context).formatDecimal(value)} ₫';

class PageControls extends StatelessWidget {
  const PageControls({
    super.key,
    required this.page,
    required this.lastPage,
    required this.change,
  });
  final int page;
  final int lastPage;
  final ValueChanged<int> change;

  @override
  Widget build(BuildContext context) {
    if (page == 1 && lastPage <= 1) return const SizedBox.shrink();
    final s = AppLocalizations.of(context);
    return OverflowBar(
      alignment: MainAxisAlignment.center,
      children: [
        TextButton(
          onPressed: page > 1 ? () => change(page - 1) : null,
          child: Text(s.previousPage),
        ),
        TextButton(
          onPressed: page < lastPage ? () => change(page + 1) : null,
          child: Text(s.nextPage),
        ),
      ],
    );
  }
}
