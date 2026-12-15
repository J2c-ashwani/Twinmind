import 'package:flutter_test/flutter_test.dart';
import 'package:twinmind/services/review_service.dart';

void main() {
  group('ReviewService substantive reply filter', () {
    test('rejects short or fallback AI replies from triggering Play review', () {
      expect(
        ReviewService.isSubstantiveReply("Tell me what happened — I'm listening."),
        false,
      );
      expect(ReviewService.isSubstantiveReply('Okay, got it.'), false);
      expect(ReviewService.isSubstantiveReply('No response'), false);
      expect(
        ReviewService.isSubstantiveReply(
          'Service is temporarily unavailable right now.',
        ),
        false,
      );
    });

    test('accepts thoughtful multi-sentence AI replies for review milestone', () {
      expect(
        ReviewService.isSubstantiveReply(
          'Notice how you promised yourself last Sunday you would pause before replying. What are you actually trying to avoid right now?',
        ),
        true,
      );
    });
  });
}
