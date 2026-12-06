import 'package:flutter_test/flutter_test.dart';
import 'package:twinmind/providers/gamification_provider.dart';
import 'package:twinmind/services/api_service.dart';

void main() {
  group('Gamification model null safety', () {
    test('Streak.fromJson handles null or empty last_activity_date after freeze purchase', () {
      final streak = Streak.fromJson({
        'id': 'streak-1',
        'streak_type': 'daily_checkin',
        'current_streak': 0,
        'longest_streak': 0,
        'last_activity_date': null,
      });

      expect(streak.id, 'streak-1');
      expect(streak.streakType, 'daily_checkin');
      expect(streak.currentStreak, 0);
      expect(streak.longestStreak, 0);
    });

    test('Achievement.fromJson and UserLevel.fromJson handle partial payloads', () {
      final ach = Achievement.fromJson({
        'id': null,
        'achievement_type': 'first_week',
        'achievement_name': 'First Week',
        'points': '25',
        'unlocked_at': '',
      });
      expect(ach.id, 'first_week');
      expect(ach.points, 25);
      expect(ach.isUnlocked, false);

      final level = UserLevel.fromJson({
        'current_level': null,
        'level_number': null,
        'experience_points': null,
      });
      expect(level.currentLevel, 'stranger');
      expect(level.levelNumber, 1);
      expect(level.experiencePoints, 0);
    });
  });

  group('ApiService display formatting', () {
    test('formatDisplayError extracts HttpException message without status wrapper', () {
      final err = HttpException('Pro subscription required', 403);
      expect(ApiService.formatDisplayError(err), 'Pro subscription required');
      expect(
        ApiService.formatDisplayError(Exception('Circle is full')),
        'Circle is full',
      );
    });
  });
}
