import 'package:flutter/foundation.dart';
import 'package:in_app_review/in_app_review.dart';
import 'package:shared_preferences/shared_preferences.dart';

class ReviewService {
  static const String _keyHasPrompted = 'has_prompted_review';
  static const String _keyChatCount = 'review_qualifying_chat_count';
  static const int _triggerMilestone = 5; // Prompt after 5 substantive AI replies

  static final InAppReview _inAppReview = InAppReview.instance;

  static bool isSubstantiveReply(String? replyText) {
    if (replyText == null) return true;
    final clean = replyText.trim();
    if (clean.length < 60) return false;
    final lower = clean.toLowerCase();
    if (lower.startsWith('no response') ||
        lower.contains("tell me what happened — i'm listening") ||
        lower.contains('temporarily unavailable')) {
      return false;
    }
    return true;
  }

  /// Increments the qualifying interaction counter and triggers Google's native
  /// in-app review prompt once the user reaches the milestone.
  /// Follows Google Play policy: no rating gate, full user autonomy.
  static Future<void> checkAndPromptReview({String? replyText}) async {
    if (kIsWeb || !isSubstantiveReply(replyText)) return;

    try {
      final prefs = await SharedPreferences.getInstance();
      final hasPrompted = prefs.getBool(_keyHasPrompted) ?? false;
      if (hasPrompted) return;

      int count = (prefs.getInt(_keyChatCount) ?? 0) + 1;
      await prefs.setInt(_keyChatCount, count);

      if (count >= _triggerMilestone) {
        if (await _inAppReview.isAvailable()) {
          await _inAppReview.requestReview();
          await prefs.setBool(_keyHasPrompted, true);
        }
      }
    } catch (e) {
      debugPrint('ReviewService.checkAndPromptReview error: $e');
    }
  }

  /// Opens the store listing directly when requested explicitly by the user (e.g. from Settings).
  static Future<void> openStoreListing() async {
    try {
      if (await _inAppReview.isAvailable()) {
        await _inAppReview.openStoreListing();
      }
    } catch (e) {
      debugPrint('ReviewService.openStoreListing error: $e');
    }
  }
}
