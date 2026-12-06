import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';

import 'package:supabase_flutter/supabase_flutter.dart';

// Custom exception for rate limiting
class RateLimitException implements Exception {
  final String message;
  RateLimitException(
      [this.message =
          'Rate limit exceeded. Please upgrade to Pro for unlimited access.']);
  @override
  String toString() => message;
}

class HttpException implements Exception {
  final String message;
  final int statusCode;
  HttpException(this.message, this.statusCode);
  @override
  String toString() => 'HttpException: $message (Status: $statusCode)';
}

class ApiService {
  static const String baseUrl = 'https://www.twingenie.app';

  // Deprecated: Token is now fetched directly from Supabase client to ensure freshness
  String? _token;

  void setToken(String token) {
    _token = token;
  }

  @visibleForTesting
  static String parseErrorMessage(String body, String fallback) {
    try {
      final decoded = json.decode(body);
      if (decoded is Map<String, dynamic>) {
        final msg = decoded['error'] ?? decoded['message'];
        if (msg is String && msg.trim().isNotEmpty) {
          return msg.trim();
        }
      }
    } catch (_) {}
    return fallback;
  }

  String _extractErrorMessage(http.Response response, String fallback) =>
      parseErrorMessage(response.body, fallback);

  Never _throwHttpError(http.Response response, String fallback) {
    throw HttpException(_extractErrorMessage(response, fallback), response.statusCode);
  }

  static String formatDisplayError(Object error,
      [String fallback = 'Something went wrong']) {
    if (error is HttpException) return error.message;
    if (error is RateLimitException) return error.message;
    final raw = error.toString().replaceFirst(RegExp(r'^Exception:\s*'), '').trim();
    return raw.isEmpty ? fallback : raw;
  }

  Map<String, String> get _headers {
    // Dynamically get the latest token from Supabase SDK
    // This handles auto-refresh automatically
    final currentToken =
        Supabase.instance.client.auth.currentSession?.accessToken ?? _token;

    return {
      'Content-Type': 'application/json',
      if (currentToken != null) 'Authorization': 'Bearer $currentToken',
    };
  }

  // Memory endpoints
  Future<List<dynamic>> getMemories() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/memory/memories'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to load memories');
  }

  Future<void> toggleMemoryFavorite(String memoryId) async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/memory/$memoryId/favorite'),
      headers: _headers,
    );
    if (response.statusCode != 200) {
      _throwHttpError(response, 'Failed to toggle favorite');
    }
  }

  // Gamification endpoints
  Future<Map<String, dynamic>> getGamificationStatus() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/gamification/status'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to load gamification status');
  }

  // Daily endpoints
  Future<List<dynamic>> getDailyChallenges() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/daily/challenges'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to load challenges');
  }

  Future<Map<String, dynamic>> completeChallenge(String challengeId, {Map<String, dynamic>? inputs}) async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/daily/challenges/$challengeId/complete'),
      headers: _headers,
      body: json.encode(inputs ?? {}),
    );
    if (response.statusCode == 200) {
      return json.decode(response.body) as Map<String, dynamic>;
    }
    _throwHttpError(response, 'Failed to complete challenge');
  }

  Future<void> submitMoodCheckIn(int mood, String? note) async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/daily/mood'),
      headers: _headers,
      body: json.encode({'mood': mood, 'note': note}),
    );
    if (response.statusCode != 200) {
      _throwHttpError(response, 'Failed to submit mood');
    }
  }

  Future<List<dynamic>> getMoodHistory({int days = 7}) async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/daily/mood/history?days=$days'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to load mood history');
  }

  // Personality endpoints
  Future<Map<String, dynamic>> getPersonalityProfile() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/personality/profile'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    throw HttpException(
        'Failed to load personality profile', response.statusCode);
  }

  Future<List<dynamic>> getQuestions() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/personality/questions'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      final data = json.decode(response.body);
      return data['questions'] ?? [];
    }
    throw Exception('Failed to load questions');
  }

  Future<void> submitAnswers(
      List<Map<String, dynamic>> answers, String token) async {
    final headers = {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer $token',
    };

    final response = await http.post(
      Uri.parse('$baseUrl/api/personality/submit-answers'),
      headers: headers,
      body: json.encode({'answers': answers}),
    );
    if (response.statusCode != 200) {
      throw Exception('Failed to submit answers');
    }
  }

  Future<Map<String, dynamic>> generatePersonality(String token) async {
    final headers = {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer $token',
    };

    final response = await http.post(
      Uri.parse('$baseUrl/api/personality/generate'),
      headers: headers,
      body: json.encode({
        'answers': []
      }), // Fix: Send empty answers array if needed or remove body if not required by backend
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    throw Exception('Failed to generate personality');
  }

  // Chat endpoints
  Future<List<dynamic>> getModes() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/chat/modes'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      final data = json.decode(response.body);
      return data['modes'] ?? [];
    }
    throw Exception('Failed to load modes');
  }

  Future<Map<String, dynamic>> getChatHistory({
    String? mode,
    String? conversationId,
  }) async {
    String url = '$baseUrl/api/chat/history?limit=50';
    if (mode != null && mode.isNotEmpty) {
      url += '&mode=$mode';
    }
    if (conversationId != null && conversationId.isNotEmpty) {
      url += '&conversation_id=$conversationId';
    }

    final response = await http.get(
      Uri.parse(url),
      headers: _headers,
    );

    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    throw Exception('Failed to load chat history');
  }

  Future<List<dynamic>> getConversations() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/conversations'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      final data = json.decode(response.body);
      return data['conversations'] ?? [];
    }
    throw Exception('Failed to load conversations');
  }

  Future<Map<String, dynamic>> createConversation(String title) async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/conversations'),
      headers: _headers,
      body: json.encode({'title': title}),
    );
    if (response.statusCode == 200) {
      final data = json.decode(response.body);
      return data['conversation'];
    }
    throw HttpException(
      _extractErrorMessage(response, 'Failed to create conversation'),
      response.statusCode,
    );
  }

  Future<List<dynamic>> getConversationMessages(String id) async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/conversations/$id'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      final data = json.decode(response.body);
      return data['messages'] ?? [];
    }
    throw HttpException(
      _extractErrorMessage(response, 'Failed to load messages'),
      response.statusCode,
    );
  }

  Future<void> deleteConversation(String id) async {
    final response = await http.delete(
      Uri.parse('$baseUrl/api/conversations/$id'),
      headers: _headers,
    );
    if (response.statusCode != 200) {
      throw HttpException(
        _extractErrorMessage(response, 'Failed to delete conversation'),
        response.statusCode,
      );
    }
  }

  Future<void> clearChatHistory() async {
    final response = await http.delete(
      Uri.parse('$baseUrl/api/chat/history'),
      headers: _headers,
    );
    if (response.statusCode != 200) {
      throw HttpException(
        _extractErrorMessage(response, 'Failed to clear chat history'),
        response.statusCode,
      );
    }
  }

  Future<Map<String, dynamic>> getAchievements() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/gamification/achievements'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to load achievements');
  }

  Future<Map<String, dynamic>> getStreaks() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/gamification/streaks'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to load streaks');
  }

  Future<Map<String, dynamic>> getLevel() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/gamification/level'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to load level');
  }

  Future<Map<String, dynamic>> sendMessage(String message, String mode,
      {String? token, String? conversationId, String? starterPromptVariant}) async {
    final currentToken = token ??
        Supabase.instance.client.auth.currentSession?.accessToken ??
        _token;

    final headers = {
      'Content-Type': 'application/json',
      if (currentToken != null) 'Authorization': 'Bearer $currentToken',
    };

    final response = await http.post(
      Uri.parse('$baseUrl/api/chat/message'),
      headers: headers,
      body: json.encode({
        'message': message,
        'mode': mode,
        if (conversationId != null) 'conversation_id': conversationId,
        if (starterPromptVariant != null) 'starter_prompt_variant': starterPromptVariant,
      }),
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    if (response.statusCode == 429) {
      throw RateLimitException(
        _extractErrorMessage(
          response,
          'Rate limit exceeded. Please upgrade to Pro for unlimited access.',
        ),
      );
    }
    throw HttpException(
      _extractErrorMessage(response, 'Failed to send message'),
      response.statusCode,
    );
  }

  /// Track funnel and activation events
  Future<void> trackEvent(String eventType, [Map<String, dynamic>? metadata]) async {
    try {
      final currentToken =
          Supabase.instance.client.auth.currentSession?.accessToken ?? _token;
      if (currentToken == null) return;
      await http.post(
        Uri.parse('$baseUrl/api/chat/track-event'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $currentToken',
        },
        body: json.encode({
          'event_type': eventType,
          'metadata': metadata ?? {},
        }),
      );
    } catch (_) {
      // Non-blocking telemetry
    }
  }

  // Insights endpoints
  Future<Map<String, dynamic>> getWeeklyInsights() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/insights/weekly'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to load insights');
  }

  // Referral endpoints
  Future<Map<String, dynamic>> getReferralCode() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/referral/code'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to load referral code');
  }

  Future<Map<String, dynamic>> getReferralStats() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/referral/stats'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to load referral stats');
  }

  Future<void> submitReferralCode(String code) async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/referral/submit'),
      headers: _headers,
      body: json.encode({'code': code}),
    );
    if (response.statusCode != 200) {
      _throwHttpError(response, 'Failed to apply referral code');
    }
  }

  // Additional Personality endpoints
  Future<Map<String, dynamic>> regeneratePersonality() async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/personality/regenerate'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    throw Exception('Failed to regenerate personality');
  }

  // Additional Memory endpoints
  Future<Map<String, dynamic>> getMemoryCount() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/memory/count'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    throw Exception('Failed to load memory count');
  }

  // Additional Insights endpoints
  Future<Map<String, dynamic>> getMonthlyInsights() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/insights/monthly'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    throw Exception('Failed to load monthly insights');
  }

  Future<Map<String, dynamic>> getEvolutionInsights() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/insights/evolution'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    throw Exception('Failed to load evolution insights');
  }

  // Subscription endpoints
  Future<Map<String, dynamic>> getSubscriptionStatus() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/subscription/status'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    throw Exception('Failed to load subscription status');
  }

  Future<Map<String, dynamic>> createCheckoutSession(String tier) async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/subscription/create-checkout'),
      headers: _headers,
      body: json.encode({'tier': tier}),
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    throw Exception('Failed to create checkout session');
  }

  Future<Map<String, dynamic>> verifyGooglePlayPurchase({
    required String productId,
    required String purchaseToken,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/subscription/google-play/verify'),
      headers: _headers,
      body: json.encode({
        'productId': productId,
        'purchaseToken': purchaseToken,
      }),
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }

    final data = json.decode(response.body.isEmpty ? '{}' : response.body);
    throw Exception(data['error'] ?? 'Failed to verify Google Play purchase');
  }

  Future<void> cancelSubscription() async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/subscription/cancel'),
      headers: _headers,
    );
    if (response.statusCode != 200) {
      throw Exception('Failed to cancel subscription');
    }
  }

  // Conversation update
  Future<void> updateConversationTitle(String id, String title) async {
    final response = await http.patch(
      Uri.parse('$baseUrl/api/conversations/$id'),
      headers: _headers,
      body: json.encode({'title': title}),
    );
    if (response.statusCode != 200) {
      throw Exception('Failed to update conversation');
    }
  }

  // Pricing endpoints
  Future<Map<String, dynamic>> getPricingPlans() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/pricing/'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    throw Exception('Failed to load pricing plans');
  }

  // Growth Circles
  Future<Map<String, dynamic>> createCircle(
      {String name = 'My Growth Circle'}) async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/circles'),
      headers: _headers,
      body: json.encode({'name': name}),
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to create circle');
  }

  Future<Map<String, dynamic>> getMyCircle() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/circles/my'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to load circle');
  }

  Future<Map<String, dynamic>> getCircleProgress(String circleId) async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/circles/$circleId/progress'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to load circle progress');
  }

  Future<Map<String, dynamic>> createCircleInvitation(String circleId) async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/circles/$circleId/invite'),
      headers: _headers,
      body: json.encode({}),
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to create invitation');
  }

  Future<Map<String, dynamic>> joinCircle(String code) async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/circles/join/$code'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to join circle');
  }

  Future<void> leaveCircle(String circleId) async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/circles/$circleId/leave'),
      headers: _headers,
    );
    if (response.statusCode != 200) {
      _throwHttpError(response, 'Failed to leave circle');
    }
  }

  // Streak Freeze
  Future<Map<String, dynamic>> getFreezeStatus() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/gamification/freeze/status'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to load freeze status');
  }

  Future<Map<String, dynamic>> purchaseStreakFreeze(String purchaseType) async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/gamification/freeze/purchase'),
      headers: _headers,
      body: json.encode({'purchaseType': purchaseType}),
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to purchase freeze');
  }

  // Motivation Cards
  Future<Map<String, dynamic>> getWeeklyMotivationCard() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/motivation-cards/weekly'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to load motivation card');
  }

  Future<Map<String, dynamic>> generateMotivationCard() async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/motivation-cards/generate'),
      headers: _headers,
      body: json.encode({}),
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to generate card');
  }

  Future<void> markCardShared(String cardId, String platform) async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/motivation-cards/$cardId/share'),
      headers: _headers,
      body: json.encode({'platform': platform}),
    );
    if (response.statusCode != 200) {
      _throwHttpError(response, 'Failed to mark as shared');
    }
  }

  // Growth Story
  Future<Map<String, dynamic>> getYearCalendar({int? year}) async {
    final currentYear = year ?? DateTime.now().year;
    final response = await http.get(
      Uri.parse('$baseUrl/api/growth-story/calendar/$currentYear'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to load year calendar');
  }

  Future<Map<String, dynamic>> getGrowthInsights(String period) async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/growth-story/insights/$period'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to load insights');
  }

  // Twin Match
  Future<Map<String, dynamic>> findUserForMatch(String identifier) async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/twin-match/find'),
      headers: _headers,
      body: json.encode({'identifier': identifier}),
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    throw Exception('User not found');
  }

  Future<Map<String, dynamic>> compareTwins(String identifier) async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/twin-match/compare'),
      headers: _headers,
      body: json.encode({'identifier': identifier}),
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    final err = json.decode(response.body);
    throw HttpException(
      err['error'] ?? 'Failed to compare',
      response.statusCode,
    );
  }

  Future<Map<String, dynamic>> inviteTwinMatch(String identifier) async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/twin-match/invite'),
      headers: _headers,
      body: json.encode({'identifier': identifier}),
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    final err = json.decode(response.body);
    throw HttpException(err['error'] ?? 'Failed to send invitation', response.statusCode);
  }

  Future<List<dynamic>> getTwinMatchInvitations() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/twin-match/invitations'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      final data = json.decode(response.body);
      return data['invitations'] as List<dynamic>? ?? [];
    }
    throw Exception('Failed to load Twin Match invitations');
  }

  Future<Map<String, dynamic>> acceptTwinMatchInvitation(String id) async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/twin-match/invitations/$id/accept'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    throw Exception('Failed to accept invitation');
  }

  Future<void> declineTwinMatchInvitation(String id) async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/twin-match/invitations/$id/decline'),
      headers: _headers,
    );
    if (response.statusCode != 200) {
      throw Exception('Failed to decline invitation');
    }
  }

  // Life Coach endpoints
  Future<List<dynamic>> getLifeCoachPrograms() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/life-coach/programs'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      final data = json.decode(response.body);
      if (data is List) {
        return data;
      }
    }
    _throwHttpError(response, 'Failed to load Life Coach programs');
  }

  Future<Map<String, dynamic>> startProgram(String programId) async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/life-coach/start'),
      headers: _headers,
      body: json.encode({'programId': programId}),
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to start program');
  }

  Future<Map<String, dynamic>> getSession(String programId) async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/life-coach/session/$programId'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to load session');
  }

  Future<Map<String, dynamic>> sendSessionMessage(
    String programId,
    String message,
    List<Map<String, String>> history,
  ) async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/life-coach/session/$programId/message'),
      headers: _headers,
      body: json.encode({
        'message': message,
        'history': history,
      }),
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to send message');
  }

  Future<Map<String, dynamic>> completeSession(String programId, String notes) async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/life-coach/session/$programId/complete'),
      headers: _headers,
      body: json.encode({'notes': notes}),
    );
    if (response.statusCode == 200) {
      final decoded = json.decode(response.body);
      return decoded is Map<String, dynamic> ? decoded : <String, dynamic>{};
    }
    _throwHttpError(response, 'Failed to complete session');
  }

  // Voice Message endpoint
  Future<Map<String, dynamic>> sendVoiceMessage(
    String audioFilePath,
    String mode,
    String? conversationId,
  ) async {
    try {
      var request = http.MultipartRequest(
        'POST',
        Uri.parse('$baseUrl/api/voice/message'),
      );

      // Add headers
      final currentToken =
          Supabase.instance.client.auth.currentSession?.accessToken ?? _token;

      if (currentToken != null) {
        request.headers['Authorization'] = 'Bearer $currentToken';
      } else {
        throw Exception('Authentication required');
      }

      // Add fields
      request.fields['mode'] = mode;
      if (conversationId != null) {
        request.fields['conversationId'] = conversationId;
      }

      // Add audio file with proper filename and extension
      final audioFile = await http.MultipartFile.fromPath(
        'audio',
        audioFilePath,
        filename: 'voice.m4a', // Specify filename with extension
        contentType: MediaType('audio', 'mp4'),
      );
      request.files.add(audioFile);

      // Send request
      final streamedResponse = await request.send();
      final response = await http.Response.fromStream(streamedResponse);

      if (response.statusCode == 200 || response.statusCode == 201) {
        final responseData = json.decode(response.body);
        return responseData;
      } else {
        // Parse error message from response
        String errorMessage = 'Failed to send voice message';
        try {
          final errorData = json.decode(response.body);
          errorMessage = errorData['error'] ?? errorMessage;
          if (errorData['details'] != null) {
            errorMessage += ': ${errorData['details']}';
          }
        } catch (_) {
          errorMessage = 'Server error: ${response.statusCode}';
        }
        throw Exception(errorMessage);
      }
    } catch (e) {
      if (e is Exception) {
        rethrow;
      }
      throw Exception('Failed to send voice message: $e');
    }
  }

  // Notification endpoints
  Future<List<dynamic>> getNotifications() async {
    final response = await http.get(
      Uri.parse('$baseUrl/api/notifications'),
      headers: _headers,
    );
    if (response.statusCode == 200) {
      return json.decode(response.body);
    }
    _throwHttpError(response, 'Failed to load notifications');
  }

  Future<void> markNotificationRead(String id) async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/notifications/$id/read'),
      headers: _headers,
    );
    if (response.statusCode != 200) {
      _throwHttpError(response, 'Failed to mark read');
    }
  }

  Future<void> deleteNotification(String id) async {
    final response = await http.delete(
      Uri.parse('$baseUrl/api/notifications/$id'),
      headers: _headers,
    );
    if (response.statusCode != 200) {
      _throwHttpError(response, 'Failed to delete notification');
    }
  }

  Future<void> updateFcmToken(String token) async {
    final url = '$baseUrl/api/notifications/device-token';
    final response = await http.post(
      Uri.parse(url),
      headers: _headers,
      body: json.encode({'token': token}),
    );

    if (response.statusCode != 200) {
      throw HttpException('Failed to update FCM token (Status ${response.statusCode})', response.statusCode);
    }
  }

  Future<void> deregisterFcmToken({String? token}) async {
    final url = '$baseUrl/api/notifications/device-token';
    final response = await http.delete(
      Uri.parse(url),
      headers: _headers,
      body: json.encode(token != null ? {'token': token} : {}),
    );

    if (response.statusCode != 200) {
      throw HttpException('Failed to deregister FCM token (Status ${response.statusCode})', response.statusCode);
    }
  }

  Future<void> deleteAccount() async {
    final response = await http.delete(
      Uri.parse('$baseUrl/api/auth/account'),
      headers: _headers,
    );
    if (response.statusCode != 200) {
      try {
        final err = json.decode(response.body);
        throw HttpException(err['error'] ?? 'Failed to delete account', response.statusCode);
      } catch (e) {
        if (e is HttpException) rethrow;
        throw HttpException('Failed to delete account (Status ${response.statusCode})', response.statusCode);
      }
    }
  }

  Future<void> deleteUserData(List<String> categories) async {
    final response = await http.delete(
      Uri.parse('$baseUrl/api/auth/data'),
      headers: _headers,
      body: json.encode({'categories': categories}),
    );
    if (response.statusCode != 200) {
      try {
        final err = json.decode(response.body);
        throw HttpException(err['error'] ?? 'Failed to delete user data', response.statusCode);
      } catch (e) {
        if (e is HttpException) rethrow;
        throw HttpException('Failed to delete user data (Status ${response.statusCode})', response.statusCode);
      }
    }
  }
}
