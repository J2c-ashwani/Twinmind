import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../services/api_service.dart';

class CoachingSessionScreen extends StatefulWidget {
  final String programId;
  final String programTitle;

  const CoachingSessionScreen({
    super.key,
    required this.programId,
    required this.programTitle,
  });

  @override
  State<CoachingSessionScreen> createState() => _CoachingSessionScreenState();
}

class _CoachingSessionScreenState extends State<CoachingSessionScreen> {
  final ApiService _apiService = ApiService();
  final TextEditingController _messageController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  
  bool _isLoading = true;
  bool _isSending = false;
  bool _isCompleting = false;
  String? _error;
  Map<String, dynamic>? _sessionData;
  final List<Map<String, String>> _messages = []; // {role: 'user'|'ai', content: '...'}
  bool _showExercise = false;

  @override
  void initState() {
    super.initState();
    _loadSession();
  }

  @override
  void dispose() {
    _messageController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  Future<void> _loadSession() async {
    // Check if user is authenticated
    final session = Supabase.instance.client.auth.currentSession;
    if (session == null) {
      if (mounted) {
        Navigator.of(context).pushReplacementNamed('/login');
      }
      return;
    }
    
    _apiService.setToken(session.accessToken);
    
    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final sessionData = await _apiService.getSession(widget.programId);
      if (!mounted) return;
      setState(() {
        _sessionData = sessionData;
        _isLoading = false;
        _error = null;

        final rawHistory = sessionData['session_history'];
        if (rawHistory is List && rawHistory.isNotEmpty) {
          _messages.clear();
          for (final m in rawHistory) {
            if (m is Map) {
              final sender = m['sender_type']?.toString();
              final role = (sender == 'user') ? 'user' : 'ai';
              final content = m['content']?.toString() ?? '';
              if (content.isNotEmpty) {
                _messages.add({
                  'role': role,
                  'content': content,
                });
              }
            }
          }
        }

        // Add initial prompt from AI if history is still empty
        if (_messages.isEmpty) {
          final initialPrompt = sessionData['content']?['initial_prompt']?.toString() ?? 'Welcome to your coaching session!';
          _messages.add({
            'role': 'ai',
            'content': initialPrompt,
          });
        }
      });
      _scrollToBottom();
    } catch (e) {
      if (!mounted) return;
      final message = ApiService.formatDisplayError(e, 'Unable to load this coaching session right now.');
      setState(() {
        _isLoading = false;
        _error = message;
      });
    }
  }

  Future<void> _sendMessage() async {
    if (_isSending || _messageController.text.trim().isEmpty) return;

    final userMsg = _messageController.text.trim();
    final optimisticMsg = {'role': 'user', 'content': userMsg};
    setState(() {
      _messages.add(optimisticMsg);
      _messageController.clear();
      _isSending = true;
    });
    _scrollToBottom();

    try {
      // Refresh token before sending
      final session = Supabase.instance.client.auth.currentSession;
      if (session == null) {
        throw Exception('Not authenticated');
      }
      _apiService.setToken(session.accessToken);

      final response = await _apiService.sendSessionMessage(
        widget.programId,
        userMsg,
        _messages,
      );

      final reply = response['response']?.toString().trim();
      if (reply == null || reply.isEmpty) {
        throw Exception('Empty response received from Life Coach.');
      }

      if (!mounted) return;
      setState(() {
        _messages.add({'role': 'ai', 'content': reply});
        _isSending = false;
      });
      _scrollToBottom();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isSending = false;
        _messages.remove(optimisticMsg);
        if (_messageController.text.trim().isEmpty) {
          _messageController.text = userMsg;
          _messageController.selection = TextSelection.fromPosition(
            TextPosition(offset: _messageController.text.length),
          );
        }
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(ApiService.formatDisplayError(e, 'Failed to send message')),
          backgroundColor: Colors.redAccent,
        ),
      );
    }
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollController.hasClients) {
        _scrollController.animateTo(
          _scrollController.position.maxScrollExtent,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOut,
        );
      }
    });
  }

  Future<void> _completeSession() async {
    if (_isCompleting) return;
    final notesController = TextEditingController();
    final messenger = ScaffoldMessenger.of(context);
    final navigator = Navigator.of(context);

    final notes = await showDialog<String>(
      context: context,
      builder: (dialogCtx) => AlertDialog(
        backgroundColor: const Color(0xFF1A1A2E),
        title: const Text(
          'Complete Session',
          style: TextStyle(color: Colors.white),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text(
              'Great job! Any notes for today?',
              style: TextStyle(color: Colors.white70),
            ),
            const SizedBox(height: 16),
            TextField(
              controller: notesController,
              style: const TextStyle(color: Colors.white),
              decoration: InputDecoration(
                hintText: 'What did you learn?',
                hintStyle: const TextStyle(color: Colors.white54),
                border: OutlineInputBorder(
                  borderSide: BorderSide(color: Colors.white.withValues(alpha: 0.2)),
                ),
                enabledBorder: OutlineInputBorder(
                  borderSide: BorderSide(color: Colors.white.withValues(alpha: 0.2)),
                ),
              ),
              maxLines: 3,
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogCtx),
            child: const Text('Cancel', style: TextStyle(color: Colors.white70)),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(dialogCtx, notesController.text.trim()),
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFF8B5CF6),
              foregroundColor: Colors.white,
            ),
            child: const Text('Complete'),
          ),
        ],
      ),
    );

    notesController.dispose();
    if (notes == null) return;

    setState(() => _isCompleting = true);
    try {
      final result = await _apiService.completeSession(widget.programId, notes);
      if (!mounted) return;
      final xp = result['xpAwarded'] is int ? result['xpAwarded'] as int : 0;
      final message = xp > 0 ? 'Session completed! +$xp XP 🎉' : 'Session completed! 🎉';
      navigator.pop();
      messenger.showSnackBar(SnackBar(content: Text(message)));
    } catch (e) {
      if (!mounted) return;
      setState(() => _isCompleting = false);
      messenger.showSnackBar(
        SnackBar(
          content: Text(ApiService.formatDisplayError(e, 'Failed to complete session')),
          backgroundColor: Colors.redAccent,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Scaffold(
        backgroundColor: Color(0xFF0F0F1E),
        body: Center(child: CircularProgressIndicator()),
      );
    }

    final dayContent = _sessionData?['content'] as Map<String, dynamic>?;
    final progress = _sessionData?['progress'] as Map<String, dynamic>?;

    if (_error != null || dayContent == null || progress == null) {
      return Scaffold(
        backgroundColor: const Color(0xFF0F0F1E),
        appBar: AppBar(
          title: Text(widget.programTitle),
          backgroundColor: const Color(0xFF1A0B2E),
          foregroundColor: Colors.white,
        ),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.error_outline, size: 48, color: Colors.redAccent),
                const SizedBox(height: 16),
                Text(
                  _error ?? 'Session content is unavailable right now.',
                  textAlign: TextAlign.center,
                  style: const TextStyle(fontSize: 16, color: Colors.white70),
                ),
                const SizedBox(height: 20),
                Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    ElevatedButton.icon(
                      onPressed: _loadSession,
                      icon: const Icon(Icons.refresh),
                      label: const Text('Retry'),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF8B5CF6),
                        foregroundColor: Colors.white,
                      ),
                    ),
                    const SizedBox(width: 12),
                    TextButton(
                      onPressed: () => Navigator.pop(context),
                      child: const Text('Back', style: TextStyle(color: Colors.white70)),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      );
    }

    final currentDay = progress['current_day']?.toString() ?? '1';
    final dayTitle = dayContent['title']?.toString() ?? 'Session';
    final dayGoal = dayContent['goal']?.toString() ?? '';
    final exerciseInstructions = dayContent['exercise_instructions']?.toString() ?? '';

    return Scaffold(
      backgroundColor: const Color(0xFF0F0F1E),
      appBar: AppBar(
        backgroundColor: const Color(0xFF1A0B2E),
        foregroundColor: Colors.white,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(widget.programTitle, style: const TextStyle(fontSize: 16)),
            Text(
              'Day $currentDay: $dayTitle',
              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w400),
            ),
          ],
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.assignment),
            onPressed: () {
              setState(() => _showExercise = !_showExercise);
            },
          ),
          IconButton(
            icon: _isCompleting
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.check_circle_outline),
            onPressed: _isCompleting ? null : _completeSession,
          ),
        ],
      ),
      body: Column(
        children: [
          // Goal Banner
          Container(
            padding: const EdgeInsets.all(12),
            color: Colors.blue.withValues(alpha: 0.14),
            child: Row(
              children: [
                const Icon(Icons.flag, color: Colors.lightBlueAccent),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    'Goal: $dayGoal',
                    style: const TextStyle(
                      fontWeight: FontWeight.w500,
                      color: Colors.white,
                    ),
                  ),
                ),
              ],
            ),
          ),

          // Exercise Panel (Collapsible)
          if (_showExercise)
            Container(
              padding: const EdgeInsets.all(16),
              color: Colors.amber.withValues(alpha: 0.14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    '📝 Today\'s Exercise',
                    style: TextStyle(
                      fontWeight: FontWeight.bold,
                      fontSize: 16,
                      color: Colors.white,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    exerciseInstructions,
                    style: const TextStyle(color: Colors.white70),
                  ),
                ],
              ),
            ),

          // Chat Area
          Expanded(
            child: ListView.builder(
              controller: _scrollController,
              padding: const EdgeInsets.all(16),
              itemCount: _messages.length,
              itemBuilder: (context, index) {
                final msg = _messages[index];
                final isUser = msg['role'] == 'user';
                return Align(
                  alignment: isUser ? Alignment.centerRight : Alignment.centerLeft,
                  child: Container(
                    margin: const EdgeInsets.only(bottom: 12),
                    padding: const EdgeInsets.all(12),
                    constraints: BoxConstraints(
                      maxWidth: MediaQuery.of(context).size.width * 0.8,
                    ),
                    decoration: BoxDecoration(
                      color: isUser ? Colors.blueAccent : Colors.grey[200],
                      borderRadius: BorderRadius.circular(16).copyWith(
                        bottomRight: isUser ? Radius.zero : null,
                        bottomLeft: !isUser ? Radius.zero : null,
                      ),
                    ),
                    child: Text(
                      msg['content']!,
                      style: TextStyle(
                        color: isUser ? Colors.white : Colors.black87,
                      ),
                    ),
                  ),
                );
              },
            ),
          ),

          // Input Area
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [Color(0xFF1A1A2E), Color(0xFF16213E)],
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
              ),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.2),
                  blurRadius: 10,
                  offset: const Offset(0, -5),
                ),
              ],
            ),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    const Color(0xFF8B5CF6).withValues(alpha: 0.1),
                    const Color(0xFF06B6D4).withValues(alpha: 0.1),
                  ],
                ),
                borderRadius: BorderRadius.circular(25),
                border: Border.all(
                  color: const Color(0xFF8B5CF6).withValues(alpha: 0.3),
                  width: 1.5,
                ),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _messageController,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 16,
                      ),
                      decoration: InputDecoration(
                        hintText: 'Type your response...',
                        hintStyle: TextStyle(
                          color: Colors.white.withValues(alpha: 0.5),
                          fontSize: 16,
                        ),
                        border: InputBorder.none,
                        contentPadding: const EdgeInsets.symmetric(vertical: 12),
                      ),
                      onSubmitted: (_) => _sendMessage(),
                    ),
                  ),
                  Container(
                    decoration: BoxDecoration(
                      gradient: const LinearGradient(
                        colors: [Color(0xFF8B5CF6), Color(0xFF06B6D4)],
                      ),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: IconButton(
                      icon: _isSending
                          ? const SizedBox(
                              width: 20,
                              height: 20,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: Colors.white,
                              ),
                            )
                          : const Icon(Icons.send, color: Colors.white, size: 20),
                      onPressed: _isSending ? null : _sendMessage,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
