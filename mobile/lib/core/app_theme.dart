import 'package:flutter/material.dart';

const dineOrange = Color(0xffb05b3b); // rgb(176, 91, 59)
const dineOrangeEnd = Color(0xff753422); // rgb(117, 52, 34)
const dineOrangeLight = Color(0xffffebc9); // rgb(255, 235, 201)
const dineInk = Color(0xff753422); // rgb(117, 52, 34)
const dineMuted = Color(0xff7a5848);
const dineBorder = Color(0xffd79771); // rgb(215, 151, 113)
const dineCream = Color(0xfffdf8f0);
const dineGreen = Color(0xff753422); // rgb(117, 52, 34)
const dineGradient = LinearGradient(
  begin: Alignment.topLeft,
  end: Alignment.bottomRight,
  colors: [dineOrangeEnd, dineOrange],
);

ThemeData dineFlowTheme(Brightness brightness) {
  final light = brightness == Brightness.light;
  final colors = ColorScheme.fromSeed(seedColor: dineOrange, brightness: brightness)
    .copyWith(
      primary: light ? dineOrange : const Color(0xffffb780),
      onPrimary: light ? Colors.white : dineInk,
      surface: light ? Colors.white : const Color(0xff1e293b),
      onSurface: light ? dineInk : const Color(0xfff8fafc),
      outlineVariant: light ? dineBorder : const Color(0xff334155),
    );
  final base = ThemeData(
    useMaterial3: true,
    brightness: brightness,
    fontFamily: 'Plus Jakarta Sans',
    colorScheme: colors,
    scaffoldBackgroundColor: light ? const Color(0xfff8fafc) : dineInk,
    appBarTheme: AppBarTheme(
      backgroundColor: colors.surface,
      foregroundColor: colors.onSurface,
      surfaceTintColor: Colors.transparent,
      titleTextStyle: TextStyle(
        fontFamily: 'Outfit', fontSize: 21, fontWeight: FontWeight.w800,
        color: colors.onSurface,
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: BorderSide(color: colors.outlineVariant),
      ),
      filled: true,
      fillColor: colors.surface,
    ),
    cardTheme: CardThemeData(
      color: colors.surface,
      elevation: 1,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: colors.outlineVariant),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        textStyle: const TextStyle(fontWeight: FontWeight.w700, fontFamily: 'Plus Jakarta Sans'),
      ),
    ),
  );
  final text = base.textTheme;
  return base.copyWith(textTheme: text.copyWith(
    headlineLarge: text.headlineLarge?.copyWith(fontFamily: 'Outfit', fontWeight: FontWeight.w700),
    headlineMedium: text.headlineMedium?.copyWith(fontFamily: 'Outfit', fontWeight: FontWeight.w700),
    titleLarge: text.titleLarge?.copyWith(fontFamily: 'Outfit', fontWeight: FontWeight.w800),
  ));
}

class DineAction extends StatelessWidget {
  const DineAction({
    super.key, required this.label, required this.onPressed, this.icon, this.pill = false,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool pill;

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(pill ? 999 : 10);
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: radius,
        gradient: onPressed == null ? null : dineGradient,
      ),
      child: FilledButton(
        onPressed: onPressed,
        style: FilledButton.styleFrom(
          backgroundColor: Colors.transparent,
          foregroundColor: Colors.white,
          shadowColor: Colors.transparent,
          shape: RoundedRectangleBorder(borderRadius: radius),
          minimumSize: const Size(44, 44),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (icon case final glyph?) ...[Icon(glyph, size: 17), const SizedBox(width: 6)],
            Flexible(child: Text(label, textAlign: TextAlign.center)),
          ],
        ),
      ),
    );
  }
}
