import 'package:flutter/material.dart';

import 'screens/editor_screen.dart';
import 'services/settings_store.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final store = SettingsStore();
  await store.load();
  runApp(NxtReceiptsApp(store: store));
}

class NxtReceiptsApp extends StatelessWidget {
  const NxtReceiptsApp({super.key, required this.store});

  final SettingsStore store;

  @override
  Widget build(BuildContext context) {
    final scheme = ColorScheme.fromSeed(seedColor: const Color(0xFF1F5FA8));

    return MaterialApp(
      title: 'NXT Receipts',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorScheme: scheme,
        useMaterial3: true,
        inputDecorationTheme: const InputDecorationTheme(
          border: OutlineInputBorder(),
        ),
        cardTheme: const CardThemeData(
          elevation: 0,
          margin: EdgeInsets.zero,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.all(Radius.circular(12)),
            side: BorderSide(color: Color(0x1F000000)),
          ),
        ),
      ),
      home: ListenableBuilder(
        listenable: store,
        builder: (_, _) => EditorScreen(store: store),
      ),
    );
  }
}
