import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/authorized_api.dart';
import '../../../core/network.dart';

final restaurantProfileProvider = FutureProvider.autoDispose<Json>((ref) async {
  final response = await ref.watch(apiProvider)!.get<Json>('restaurant');
  return response.data!['data'] as Json;
});
