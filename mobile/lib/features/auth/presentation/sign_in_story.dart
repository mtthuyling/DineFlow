import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../core/app_theme.dart';
import '../../../l10n/app_localizations.dart';

class SignInStory extends StatelessWidget {
  const SignInStory({super.key, required this.compact});

  final bool compact;

  @override
  Widget build(BuildContext context) {
    final strings = AppLocalizations.of(context);
    return ColoredBox(
      color: const Color(0xff123e32),
      child: Padding(
        padding: EdgeInsets.symmetric(
          horizontal: compact ? 24 : 44,
          vertical: compact ? 24 : 42,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 45,
                  height: 45,
                  decoration: BoxDecoration(
                    color: dineOrange,
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: const Icon(
                    LucideIcons.utensils,
                    color: Colors.white,
                    size: 23,
                  ),
                ),
                const SizedBox(width: 11),
                Expanded(
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    alignment: Alignment.centerLeft,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text.rich(
                          const TextSpan(
                            text: 'Dine',
                            children: [
                              TextSpan(
                                text: 'Flow',
                                style: TextStyle(color: Color(0xffff9b59)),
                              ),
                            ],
                          ),
                          semanticsLabel: 'DineFlow',
                          style: TextStyle(
                            fontFamily: 'Outfit',
                            fontSize: compact ? 25 : 27,
                            color: const Color(0xfff8f5ed),
                            fontWeight: FontWeight.w700,
                            letterSpacing: -.8,
                          ),
                        ),
                        Text(
                          strings.authBrandLine,
                          style: const TextStyle(
                            fontSize: 8,
                            letterSpacing: 2.1,
                            color: Color(0xffc4d3c8),
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
            SizedBox(height: compact ? 22 : 68),
            Text.rich(
              TextSpan(
                text: '${strings.authStoryTitle}\n',
                children: [
                  TextSpan(
                    text: strings.authStoryAccent,
                    style: const TextStyle(color: Color(0xffffb57e)),
                  ),
                ],
              ),
              style: TextStyle(
                fontFamily: 'Outfit',
                color: const Color(0xfffffaf1),
                fontSize: compact
                    ? 30
                    : (MediaQuery.sizeOf(context).width * .033).clamp(34, 49),
                letterSpacing: compact ? -1 : -1.8,
                fontWeight: FontWeight.w600,
                height: 1.15,
              ),
            ),
            const SizedBox(height: 15),
            Text(
              strings.authStoryBody,
              style: const TextStyle(color: Color(0xffbdd0c5), height: 1.65),
            ),
            if (!compact) ...[
              const SizedBox(height: 32),
              const Center(child: _Plate()),
            ],
          ],
        ),
      ),
    );
  }
}

class _Plate extends StatelessWidget {
  const _Plate();

  @override
  Widget build(BuildContext context) {
    return ExcludeSemantics(
      child: SizedBox(
        width: 288,
        height: 258,
        child: Stack(
          alignment: Alignment.center,
          children: [
            for (final size in [246.0, 214.0])
              Container(
                width: size,
                height: size,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  border: Border.all(color: Colors.white12),
                ),
              ),
            Transform.rotate(
              angle: -.16,
              child: Container(
                width: 196,
                height: 196,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: const Color(0xfff3efe3),
                  border: Border.all(color: const Color(0xffe5e2d5), width: 7),
                  boxShadow: const [
                    BoxShadow(
                      color: Color(0x60061e28),
                      blurRadius: 28,
                      offset: Offset(7, 15),
                    ),
                  ],
                ),
                child: Center(
                  child: Container(
                    width: 140,
                    height: 140,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      border: Border.all(color: const Color(0xffd7d7c7)),
                    ),
                    child: const Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(
                          LucideIcons.utensils,
                          size: 51,
                          color: Color(0xff486451),
                        ),
                        SizedBox(height: 5),
                        Text(
                          'made with love',
                          style: TextStyle(
                            color: Color(0xff486451),
                            fontStyle: FontStyle.italic,
                          ),
                        ),
                        Icon(
                          LucideIcons.heart,
                          size: 15,
                          color: Color(0xffd58b53),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
            const Positioned(
              right: 10,
              bottom: 34,
              child: Icon(
                LucideIcons.sparkles,
                color: Color(0xffe9b17b),
                size: 28,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
