import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

class TestPreferences extends Fake implements SharedPreferencesAsync {
  @override
  Future<void> remove(String key) async {
    values.remove(key);
  }

  final values = <String, String>{};
  @override
  Future<String?> getString(String key) async => values[key];
  @override
  Future<void> setString(String key, String value) async {
    values[key] = value;
  }
}
