import 'package:flutter_test/flutter_test.dart';
import 'package:twinmind/services/api_service.dart';

void main() {
  group('ApiService error extraction', () {
    test('extracts exact 400 validation message from backend JSON', () {
      const body = '{"error":"Message too long. Maximum 5000 characters."}';
      final msg = ApiService.parseErrorMessage(body, 'Failed to send message');
      expect(msg, 'Message too long. Maximum 5000 characters.');
    });

    test('falls back to message key if error key is absent', () {
      const body = '{"message":"Conversation not found"}';
      final msg = ApiService.parseErrorMessage(body, 'Failed to send message');
      expect(msg, 'Conversation not found');
    });

    test('falls back gracefully on non-JSON or empty error payload', () {
      expect(
        ApiService.parseErrorMessage('<html>502 Bad Gateway</html>', 'Failed to send message'),
        'Failed to send message',
      );
      expect(
        ApiService.parseErrorMessage('{"error":"   "}', 'Failed to send message'),
        'Failed to send message',
      );
    });

    test('HttpException preserves exact message and status code', () {
      final err = HttpException('Message too long. Maximum 5000 characters.', 400);
      expect(err.message, 'Message too long. Maximum 5000 characters.');
      expect(err.statusCode, 400);
    });
  });
}
