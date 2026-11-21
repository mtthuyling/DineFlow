import 'package:flutter/material.dart';

const dineOrange = Color(0xff17765a);
const dineOrangeEnd = Color(0xff105642);
const dineOrangeLight = Color(0xffedf5ef);
const dineInk = Color(0xff122520);
const dineMuted = Color(0xff54665e);
const dineBorder = Color(0xffe7eae5);
const dineCream = Color(0xfff7f8f5);
const dineGreen = Color(0xff133e2c);
const dineGradient = LinearGradient(
  begin: Alignment.topLeft,
  end: Alignment.bottomRight,
  colors: [dineOrange, dineOrangeEnd],
);

ThemeData dineFlowTheme(Brightness brightness) {
  final light = brightness == Brightness.light;
  final colors =
      ColorScheme.fromSeed(
        seedColor: dineOrange,
        brightness: brightness,
      ).copyWith(
        primary: light ? dineOrange : const Color(0xffffb780),
        onPrimary: light ? Colors.white : dineInk,
        surface: light ? Colors.white : const Color(0xff1e293b),
        onSurface: light ? dineInk : const Color(0xfff7f8f5),
        outlineVariant: light ? dineBorder : const Color(0xff334155),
      );
  final base = ThemeData(
    useMaterial3: true,
    brightness: brightness,
    fontFamily: 'Plus Jakarta Sans',
    splashFactory: InkRipple.splashFactory,
    colorScheme: colors,
    scaffoldBackgroundColor: light ? const Color(0xfff7f8f5) : dineInk,
    appBarTheme: AppBarTheme(
      backgroundColor: colors.surface,
      foregroundColor: colors.onSurface,
      surfaceTintColor: Colors.transparent,
      titleTextStyle: TextStyle(
        fontFamily: 'Outfit',
        fontSize: 21,
        fontWeight: FontWeight.w800,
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
        textStyle: const TextStyle(
          fontWeight: FontWeight.w700,
          fontFamily: 'Plus Jakarta Sans',
        ),
      ),
    ),
  );
  final text = base.textTheme;
  return base.copyWith(
    textTheme: text.copyWith(
      headlineLarge: text.headlineLarge?.copyWith(
        fontFamily: 'Outfit',
        fontWeight: FontWeight.w700,
      ),
      headlineMedium: text.headlineMedium?.copyWith(
        fontFamily: 'Outfit',
        fontWeight: FontWeight.w700,
      ),
      titleLarge: text.titleLarge?.copyWith(
        fontFamily: 'Outfit',
        fontWeight: FontWeight.w800,
      ),
    ),
  );
}

class DineAction extends StatelessWidget {
  const DineAction({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.pill = false,
    this.fill,
    this.iconAfter = false,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool pill;
  final Color? fill;
  final bool iconAfter;

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(pill ? 999 : 10);
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: radius,
        gradient: onPressed == null || fill != null ? null : dineGradient,
        color: onPressed == null ? null : fill,
      ),
      child: FilledButton(
        onPressed: onPressed,
        style: FilledButton.styleFrom(
          backgroundColor: Colors.transparent,
          foregroundColor: Colors.white,
          shadowColor: Colors.transparent,
          shape: RoundedRectangleBorder(borderRadius: radius),
          minimumSize: Size(48, fill == null ? 48 : 49),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (icon != null && !iconAfter) ...[
              Icon(icon, size: 17),
              const SizedBox(width: 6),
            ],
            Flexible(child: Text(label, textAlign: TextAlign.center)),
            if (icon != null && iconAfter) ...[
              const SizedBox(width: 8),
              Icon(icon, size: 17),
            ],
          ],
        ),
      ),
    );
  }
}
