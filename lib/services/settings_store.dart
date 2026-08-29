import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Business details that stay the same on every receipt, plus the logo.
/// Persisted locally so the user only types them once.
class AppSettings {
  AppSettings({
    this.productHeading = 'Concrete Rebar\nCover Spacer Blocks',
    this.sellerName = 'Adeel Arshad',
    this.sellerPhone = '03006365282',
    this.currency = 'Rs.',
    this.logoPath,
  });

  String productHeading;
  String sellerName;
  String sellerPhone;
  String currency;

  /// Path to a logo the user picked from their device. When null (or the file
  /// is gone) the bundled NXT Coatings logo is used.
  String? logoPath;

  bool get hasCustomLogo =>
      logoPath != null && File(logoPath!).existsSync();

  AppSettings copy() => AppSettings(
        productHeading: productHeading,
        sellerName: sellerName,
        sellerPhone: sellerPhone,
        currency: currency,
        logoPath: logoPath,
      );
}

/// Loads/saves [AppSettings] and notifies listeners so the receipt preview
/// refreshes as soon as something changes.
class SettingsStore extends ChangeNotifier {
  static const _kProductHeading = 'productHeading';
  static const _kSellerName = 'sellerName';
  static const _kSellerPhone = 'sellerPhone';
  static const _kCurrency = 'currency';
  static const _kLogoPath = 'logoPath';

  AppSettings _settings = AppSettings();
  AppSettings get settings => _settings;

  Future<void> load() async {
    final prefs = await SharedPreferences.getInstance();
    final defaults = AppSettings();
    _settings = AppSettings(
      productHeading:
          prefs.getString(_kProductHeading) ?? defaults.productHeading,
      sellerName: prefs.getString(_kSellerName) ?? defaults.sellerName,
      sellerPhone: prefs.getString(_kSellerPhone) ?? defaults.sellerPhone,
      currency: prefs.getString(_kCurrency) ?? defaults.currency,
      logoPath: prefs.getString(_kLogoPath),
    );
    notifyListeners();
  }

  Future<void> save(AppSettings next) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kProductHeading, next.productHeading);
    await prefs.setString(_kSellerName, next.sellerName);
    await prefs.setString(_kSellerPhone, next.sellerPhone);
    await prefs.setString(_kCurrency, next.currency);
    if (next.logoPath == null) {
      await prefs.remove(_kLogoPath);
    } else {
      await prefs.setString(_kLogoPath, next.logoPath!);
    }
    _settings = next;
    notifyListeners();
  }
}
