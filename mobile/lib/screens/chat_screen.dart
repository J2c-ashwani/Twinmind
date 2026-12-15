import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_markdown/flutter_markdown.dart';
import 'package:provider/provider.dart';
import '../services/auth_service.dart';
import '../services/api_service.dart';
import '../models/chat_message.dart';
import 'package:emoji_picker_flutter/emoji_picker_flutter.dart';
import 'package:permission_handler/permission_handler.dart';
import 'dart:io';
import 'package:flutter/foundation.dart' show kIsWeb;
import '../widgets/voice_recorder_widget.dart';
import '../widgets/audio_message_bubble.dart';
import 'package:share_plus/share_plus.dart';
import '../services/review_service.dart';

class ChatScreen extends StatefulWidget {
  const ChatScreen({Key? key}) : super(key: key);

  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  static const int _maxMessageLength = 5000;

  final TextEditingController _messageController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();

  List<ChatMessage> _messages = [];
  List<dynamic> _conversations = [];
  String? _currentConversationId;
  List<Map<String, dynamic>> _modes = [];
  String _currentMode = 'normal';
  String _twinName = 'Your Twin';
  bool _isLoading = false;
  late ApiService _api;

  // Voice & Emoji
  bool _showEmojiPicker = false;
  bool _showVoiceRecorder = false;
  bool _showModeDropdown = false;
  bool _starterPromptTracked = false;
  FocusNode _focusNode = FocusNode();

  @override
  void initState() {
    super.initState();
    _messageController.addListener(_onMessageChanged);
    _initializeChat();

    // Check for conversation ID in route arguments (for deep linking)
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final args =
          ModalRoute.of(context)?.settings.arguments as Map<String, dynamic>?;
      if (args != null && args['conversationId'] != null) {
        _selectConversation(args['conversationId']);
      }
    });

    _focusNode.addListener(() {
      if (_focusNode.hasFocus) {
        setState(() {
          _showEmojiPicker = false;
          _showVoiceRecorder = false;
        });
      }
    });
  }

  Future<void> _initializeChat() async {
    final authService = Provider.of<AuthService>(context, listen: false);
    final token = authService.getAccessToken();

    if (token == null) {
      // No valid session - redirect to login
      if (mounted) {
        Navigator.pushReplacementNamed(context, '/login');
      }
      return;
    }

    _api = ApiService();
    _api.setToken(token);
    _api.trackEvent('chat_screen_opened');

    try {
      // Load profile
      try {
        final profile = await _api.getPersonalityProfile();
        if (!mounted) return;
        setState(() {
          _twinName = profile['personality']['twin_name'] ?? 'Your Twin';
        });
      } catch (e) {
        print('Profile load failed: $e');
      }

      // Load modes
      try {
        final modes = await _api.getModes();
        if (!mounted) return;
        setState(() {
          _modes = List<Map<String, dynamic>>.from(modes);
        });
      } catch (e) {
        print('Modes load failed: $e');
        if (!mounted) return;
        setState(() {
          _modes = [
            {
              'id': 'normal',
              'name': 'Normal Twin',
              'description': 'Your authentic digital twin',
              'available': true,
            },
            {
              'id': 'future',
              'name': 'Future Twin',
              'description': '5 years wiser',
              'available': true,
              'requiresPro': true,
            },
            {
              'id': 'dark',
              'name': 'Dark Twin',
              'description': 'Brutally honest',
              'available': true,
              'requiresPro': true,
            },
            {
              'id': 'therapist',
              'name': 'Therapist Twin',
              'description': 'Compassionate healing',
              'available': true,
            },
          ];
        });
      }

      await _loadConversations();
    } catch (e) {
      _showError(e.toString());
    }
  }

  Future<void> _loadConversations() async {
    try {
      final conversations = await _api.getConversations();
      setState(() {
        _conversations = conversations;
      });

      // Auto-select latest conversation if none is active so user immediately sees Twin greeting
      if (_currentConversationId == null && conversations.isNotEmpty) {
        await _selectConversation(conversations.first['id']);
      }
    } catch (e) {
      print('Conversations load failed: $e');
    }
  }

  Future<void> _selectConversation(String id) async {
    try {
      setState(() {
        _currentConversationId = id;
        _isLoading = true;
      });

      // Update navigation to reflect conversation ID (web parity)
      // This enables shareable URLs and proper back navigation
      if (mounted) {
        // Note: Flutter web doesn't support pushReplacement with arguments easily
        // But we store the ID in state for session persistence
      }

      final response = await _api.getChatHistory(conversationId: id);
      final history = response['history'] ?? [];
      setState(() {
        _messages = (history as List)
            .map((m) {
              // Parse JSON-encoded messages (legacy data fix)
              if (m['message'] is String) {
                String messageText = m['message'];
                if (messageText.trim().startsWith('{') &&
                    messageText.trim().endsWith('}')) {
                  try {
                    final parsed = json.decode(messageText);
                    if (parsed['message'] != null) {
                      m['message'] = parsed['message'];
                    }
                  } catch (e) {
                    // Not JSON, use as-is
                  }
                }
              }
              return ChatMessage.fromJson(m);
            })
            .toList()
            .cast<ChatMessage>();

        // Explicitly sort by date (Newest first) to ensure correct order
        // regardless of backend response. With ListView(reverse: true),
        // Index 0 (Newest) appears at the bottom.
        //
        // ARCHITECTURE NOTE for Future Features:
        // - Sort Order: [Newest, ..., Oldest]
        // - New Message: Use _messages.insert(0, msg) to add to bottom.
        // - Pagination (Load Old): Use _messages.addAll([old_msg1, ...])
        //   to add to top (end of list).
        _messages.sort((a, b) => b.createdAt.compareTo(a.createdAt));
        _isLoading = false;
      });
      if (_messages.isNotEmpty && _messages.first.sender == 'ai' && _messages.length == 1) {
        _api.trackEvent('opening_message_shown');
      }
      _scrollToBottom();
    } catch (e) {
      print('Messages load failed: $e');
      setState(() {
        _isLoading = false;
      });
    }
  }

  Future<void> _createNewChat() async {
    // Don't create conversation in DB yet - wait for first message
    setState(() {
      _currentConversationId = null; // Clear conversation ID for new chat
      _messages = []; // Clear messages
    });
  }

  Future<void> _deleteConversation(String id) async {
    try {
      await _api.deleteConversation(id);
      setState(() {
        _conversations.removeWhere((c) => c['id'] == id);
      });

      if (_currentConversationId == id) {
        if (_conversations.isNotEmpty) {
          _selectConversation(_conversations[0]['id']);
        } else {
          _createNewChat();
        }
      }
    } catch (e) {
      _showError('Failed to delete chat');
    }
  }

  void _scrollToBottom() {
    if (_scrollController.hasClients) {
      // Small delay to ensure list is rendered
      Future.delayed(const Duration(milliseconds: 100), () {
        _scrollController.animateTo(
          0.0, // Scroll to bottom (start of list in reverse mode)
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOut,
        );
      });
    }
  }

  void _onMessageChanged() {
    if (mounted) {
      setState(() {});
    }
  }

  void _restoreDraft(String messageText) {
    if (_messageController.text.isEmpty) {
      _messageController
        ..text = messageText
        ..selection = TextSelection.fromPosition(
          TextPosition(offset: messageText.length),
        );
    }
  }

  Future<void> _sendMessage([String? customText, String? starterVariant]) async {
    final messageText = (customText ?? _messageController.text).trim();
    if (messageText.isEmpty || _isLoading) return;

    if (messageText.length > _maxMessageLength) {
      _showError(
        'Message too long. Maximum $_maxMessageLength characters (${messageText.length} entered). Please shorten it or send in parts.',
      );
      return;
    }

    if (customText == null) {
      _messageController.clear();
    }

    final optimisticId = DateTime.now().microsecondsSinceEpoch.toString();

    setState(() {
      _messages.insert(
          0,
          ChatMessage(
            id: optimisticId,
            message: messageText,
            sender: 'user',
            mode: _currentMode,
            createdAt: DateTime.now(),
          ));
      _isLoading = true;
    });

    _scrollToBottom();

    try {
      final response = await _api.sendMessage(
        messageText,
        _currentMode,
        conversationId: _currentConversationId,
        starterPromptVariant: starterVariant,
      );

      // Update conversation ID from response (for new conversations)
      if (response['conversation_id'] != null &&
          _currentConversationId != response['conversation_id']) {
        setState(() {
          _currentConversationId = response['conversation_id'];
        });
        // Reload conversations to update the sidebar
        await _loadConversations();
      }

      // Extract message text (handle both string and object responses) - matching web app logic
      var messageData = response['message'];
      String aiMessage = '';

      if (messageData is String) {
        aiMessage = messageData;
        // Check if it's a JSON string
        if (aiMessage.trim().startsWith('{') &&
            aiMessage.trim().endsWith('}')) {
          try {
            final parsed = json.decode(aiMessage);
            if (parsed['message'] != null) {
              aiMessage = parsed['message'];
            }
          } catch (e) {
            // Not JSON, keep original string
          }
        }
      } else if (messageData is Map) {
        // Check for nested message.message (matching web app logic line 148-150)
        if (messageData['message'] != null) {
          aiMessage = messageData['message'] is String
              ? messageData['message']
              : (messageData['message']['message'] ?? json.encode(messageData));
        } else {
          aiMessage = json.encode(messageData);
        }
      } else {
        aiMessage = messageData?.toString() ?? 'No response';
      }

      setState(() {
        _messages.insert(
            0,
            ChatMessage(
              id: (DateTime.now().millisecondsSinceEpoch + 1).toString(),
              message: aiMessage,
              sender: 'ai',
              mode: _currentMode,
              createdAt: DateTime.now(), // Use current time like web app
            ));
        _isLoading = false;
      });

      _scrollToBottom();
      ReviewService.checkAndPromptReview(replyText: aiMessage);
    } on RateLimitException {
      setState(() {
        _messages.removeWhere((msg) => msg.id == optimisticId);
        if (customText == null) _restoreDraft(messageText);
        _isLoading = false;
      });
      _showUpgradeDialog();
    } on HttpException catch (e) {
      setState(() {
        _messages.removeWhere((msg) => msg.id == optimisticId);
        if (customText == null) _restoreDraft(messageText);
        _isLoading = false;
      });
      _showError(e.message);
    } catch (e) {
      setState(() {
        _messages.removeWhere((msg) => msg.id == optimisticId);
        if (customText == null) _restoreDraft(messageText);
        _isLoading = false;
      });
      _showError(e.toString().replaceFirst('Exception: ', ''));
    }
  }

  void _showUpgradeDialog() {
    showDialog(
      context: context,
      builder: (context) => Dialog(
        backgroundColor: Colors.transparent,
        child: Container(
          padding: const EdgeInsets.all(24),
          decoration: BoxDecoration(
            gradient: const LinearGradient(
              colors: [Color(0xFF1A1A2E), Color(0xFF16213E)],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
            borderRadius: BorderRadius.circular(24),
            border: Border.all(
              color: const Color(0xFF8B5CF6).withOpacity(0.3),
              width: 2,
            ),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [Color(0xFF8B5CF6), Color(0xFFEC4899)],
                  ),
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.rocket_launch,
                  color: Colors.white,
                  size: 40,
                ),
              ),
              const SizedBox(height: 20),
              const Text(
                'Message Limit Reached',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 22,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 12),
              Text(
                'You\'ve reached your free message limit for now.\nSubscribe with Google Play for unlimited conversations.',
                textAlign: TextAlign.center,
                style: TextStyle(
                  color: Colors.white.withOpacity(0.7),
                  fontSize: 14,
                  height: 1.45,
                ),
              ),
              const SizedBox(height: 24),
              Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Container(
                    decoration: BoxDecoration(
                      gradient: const LinearGradient(
                        colors: [Color(0xFF8B5CF6), Color(0xFFEC4899)],
                      ),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: ElevatedButton.icon(
                      onPressed: () {
                        Navigator.pop(context);
                        Navigator.pushNamed(context, '/subscription');
                      },
                      icon: const Icon(Icons.workspace_premium, size: 20),
                      label: const Text(
                        'Upgrade to Premium',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: Colors.transparent,
                        foregroundColor: Colors.white,
                        shadowColor: Colors.transparent,
                        textStyle: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                        ),
                        padding: const EdgeInsets.symmetric(vertical: 16),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(14),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),
                  OutlinedButton(
                    onPressed: () => Navigator.pop(context),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: Colors.white,
                      side: BorderSide(
                        color: Colors.white.withOpacity(0.3),
                      ),
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                    ),
                    child: const Text('Maybe Later'),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _toggleVoiceRecorder() {
    setState(() {
      _showVoiceRecorder = !_showVoiceRecorder;
      if (_showVoiceRecorder) {
        _showEmojiPicker = false;
        _focusNode.unfocus();
      }
    });
  }

  Future<void> _handleVoiceSend(File audioFile, int duration) async {
    setState(() {
      _showVoiceRecorder = false;
      _isLoading = true;
    });

    // Add optimistic user message
    final optimisticId = DateTime.now().millisecondsSinceEpoch.toString();
    setState(() {
      _messages.insert(
          0,
          ChatMessage(
            id: optimisticId,
            message:
                '🎤 Voice message (${duration ~/ 60}:${(duration % 60).toString().padLeft(2, '0')})',
            sender: 'user',
            mode: _currentMode,
            createdAt: DateTime.now(),
          ));
    });

    try {
      // Upload voice file and get response
      final response = await _api.sendVoiceMessage(
        audioFile.path,
        _currentMode,
        _currentConversationId,
      );

      // Update conversation ID if provided
      if (response['conversationId'] != null ||
          response['conversation_id'] != null) {
        setState(() {
          _currentConversationId =
              response['conversationId'] ?? response['conversation_id'];
        });
      }

      // Update user message with transcription if available
      if (response['userMessage'] != null) {
        setState(() {
          final index = _messages.indexWhere((msg) => msg.id == optimisticId);
          if (index != -1) {
            _messages[index] = ChatMessage(
              id: optimisticId,
              message: response['userMessage'],
              sender: 'user',
              mode: _currentMode,
              createdAt: _messages[index].createdAt,
              audioUrl: response['userAudioUrl'],
            );
          }
        });
      }

      // Add AI response
      setState(() {
        _messages.insert(
            0,
            ChatMessage(
              id: (DateTime.now().millisecondsSinceEpoch + 1).toString(),
              message: response['aiResponse'] ??
                  response['message'] ??
                  'Response received',
              sender: 'ai',
              mode: _currentMode,
              createdAt: DateTime.now(),
              audioUrl: response['audioUrl'],
            ));
      });

      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('🎤 Voice message sent!'),
          backgroundColor: Colors.green,
        ),
      );
    } catch (e) {
      // Remove optimistic message on error
      setState(() {
        _messages.removeWhere((msg) => msg.id == optimisticId);
      });

      _showError(
          'Failed to send voice message: ${e.toString().replaceAll('Exception: ', '')}');
    } finally {
      setState(() {
        _isLoading = false;
      });
    }
  }

  void _onEmojiSelected(Category? category, Emoji emoji) {
    _messageController.text += emoji.emoji;
  }

  void _onBackspacePressed() {
    _messageController
      ..text = _messageController.text.characters.skipLast(1).toString()
      ..selection = TextSelection.fromPosition(
        TextPosition(offset: _messageController.text.length),
      );
  }

  void _showError(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(
            message,
            style: const TextStyle(color: Colors.white),
          ),
          backgroundColor: Colors.red.shade700,
          behavior: SnackBarBehavior.floating,
          duration: const Duration(seconds: 5),
        ),
      );
  }

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: () {
        FocusScope.of(context).unfocus();
        setState(() {
          _showEmojiPicker = false;
          _showVoiceRecorder = false;
          _showModeDropdown = false;
        });
      },
      child: Scaffold(
        key: _scaffoldKey,
        drawer: _buildDrawer(),
        body: Container(
          decoration: const BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [Color(0xFF0F0F1E), Color(0xFF1A0B2E), Color(0xFF0F0F1E)],
            ),
          ),
          child: SafeArea(
            child: Column(
              children: [
                // Header
                Container(
                  margin: const EdgeInsets.all(16),
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: Colors.white.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: Colors.white.withOpacity(0.2)),
                  ),
                  child: Row(
                    children: [
                      IconButton(
                        onPressed: () =>
                            _scaffoldKey.currentState?.openDrawer(),
                        icon: const Icon(Icons.menu),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: InkWell(
                          onTap: () {
                            setState(() {
                              _showModeDropdown = !_showModeDropdown;
                            });
                          },
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                _twinName,
                                style: const TextStyle(
                                  fontSize: 18,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              Row(
                                children: [
                                  Text(
                                    _modes.firstWhere(
                                            (m) => m['id'] == _currentMode,
                                            orElse: () => {
                                                  'name': 'Normal Twin'
                                                })['name'] ??
                                        'Normal Twin',
                                    style: TextStyle(
                                      fontSize: 14,
                                      color: Colors.white.withOpacity(0.6),
                                    ),
                                  ),
                                  const SizedBox(width: 4),
                                  Icon(
                                    _showModeDropdown
                                        ? Icons.keyboard_arrow_up
                                        : Icons.keyboard_arrow_down,
                                    size: 16,
                                    color: Colors.white.withOpacity(0.6),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ),
                      IconButton(
                        onPressed: () =>
                            Navigator.pushNamed(context, '/profile'),
                        icon: const Icon(Icons.person_outline),
                      ),
                    ],
                  ),
                ),

                // Mode dropdown
                if (_showModeDropdown)
                  Container(
                    margin: const EdgeInsets.symmetric(horizontal: 16),
                    decoration: BoxDecoration(
                      color: const Color(0xFF1A1A2E),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: Colors.white.withOpacity(0.1)),
                    ),
                    child: Column(
                      children: _modes.map((mode) {
                        final isSelected = mode['id'] == _currentMode;
                        final isAvailable = mode['available'] == true;
                        final requiresPro = mode['requiresPro'] == true;

                        return InkWell(
                          onTap: isAvailable
                              ? () {
                                  setState(() {
                                    _currentMode = mode['id'];
                                    _showModeDropdown = false;
                                  });
                                }
                              : null,
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 16, vertical: 12),
                            decoration: BoxDecoration(
                              border: Border(
                                bottom: BorderSide(
                                  color: Colors.white.withOpacity(0.05),
                                  width: 1,
                                ),
                              ),
                            ),
                            child: Row(
                              children: [
                                if (isSelected)
                                  const Icon(Icons.check,
                                      color: Color(0xFF9333EA), size: 20)
                                else
                                  const SizedBox(width: 20),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        mode['name'],
                                        style: TextStyle(
                                          fontSize: 16,
                                          fontWeight: isSelected
                                              ? FontWeight.w600
                                              : FontWeight.normal,
                                          color: isAvailable
                                              ? Colors.white
                                              : Colors.white.withOpacity(0.4),
                                        ),
                                      ),
                                      if (mode['description'] != null)
                                        Text(
                                          mode['description'],
                                          style: TextStyle(
                                            fontSize: 12,
                                            color:
                                                Colors.white.withOpacity(0.5),
                                          ),
                                        ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        );
                      }).toList(),
                    ),
                  ),

                // Messages
                Expanded(
                  child: _messages.isEmpty && !_isLoading
                      ? Center(child: _buildProactiveGreeting())
                      : ListView.builder(
                          reverse: true, // Start from bottom
                          controller: _scrollController,
                          padding: const EdgeInsets.all(16),
                          itemCount: _messages.length + (_isLoading ? 1 : 0),
                          itemBuilder: (context, index) {
                            if (_isLoading) {
                              if (index == 0) {
                                return _buildLoadingBubble();
                              }
                              // Shift index by 1 since index 0 is used for loading bubble
                              final message = _messages[index - 1];
                              return _buildMessageBubble(message);
                            }

                            final message = _messages[index];
                            return _buildMessageBubble(message);
                          },
                        ),
                ),

                // Voice Recorder
                if (_showVoiceRecorder)
                  Padding(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                    child: VoiceRecorderWidget(
                      onSend: _handleVoiceSend,
                      onCancel: () =>
                          setState(() => _showVoiceRecorder = false),
                    ),
                  ),

                // Input
                Container(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    children: [
                      if (_messageController.text.isNotEmpty)
                        Padding(
                          padding: const EdgeInsets.only(
                              left: 8, right: 8, bottom: 6),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.end,
                            children: [
                              Text(
                                _messageController.text.length >
                                        _maxMessageLength
                                    ? '${_messageController.text.length} / $_maxMessageLength (Too long)'
                                    : '${_messageController.text.length} / $_maxMessageLength',
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: _messageController.text.length >
                                          _maxMessageLength
                                      ? FontWeight.w600
                                      : FontWeight.normal,
                                  color: _messageController.text.length >
                                          _maxMessageLength
                                      ? Colors.redAccent
                                      : _messageController.text.length >= 4200
                                          ? Colors.amberAccent
                                          : Colors.white38,
                                ),
                              ),
                            ],
                          ),
                        ),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 16),
                        decoration: BoxDecoration(
                          color: Colors.white.withOpacity(0.1),
                          borderRadius: BorderRadius.circular(25),
                          border: Border.all(
                            color: _messageController.text.length >
                                    _maxMessageLength
                                ? Colors.redAccent
                                : Colors.white.withOpacity(0.2),
                          ),
                        ),
                        child: Row(
                          children: [
                            IconButton(
                              icon: Icon(
                                _showEmojiPicker
                                    ? Icons.keyboard
                                    : Icons.emoji_emotions_outlined,
                                color: Colors.white70,
                              ),
                              onPressed: () {
                                setState(() {
                                  _showEmojiPicker = !_showEmojiPicker;
                                  if (_showEmojiPicker) {
                                    _focusNode.unfocus();
                                  } else {
                                    _focusNode.requestFocus();
                                  }
                                });
                              },
                            ),
                            Expanded(
                              child: TextField(
                                controller: _messageController,
                                focusNode: _focusNode,
                                decoration: const InputDecoration(
                                  hintText: 'Message your twin...',
                                  border: InputBorder.none,
                                ),
                                maxLines: null,
                              ),
                            ),
                            if (_messageController.text.isEmpty)
                              IconButton(
                                onPressed: _toggleVoiceRecorder,
                                icon: Icon(
                                  _showVoiceRecorder ? Icons.close : Icons.mic,
                                  color: _showVoiceRecorder
                                      ? Colors.red
                                      : Colors.white70,
                                ),
                              ),
                            IconButton(
                              onPressed: _sendMessage,
                              icon: Container(
                                padding: const EdgeInsets.all(8),
                                decoration: const BoxDecoration(
                                  gradient: LinearGradient(
                                    colors: [
                                      Color(0xFF9333EA),
                                      Color(0xFF3B82F6)
                                    ],
                                  ),
                                  shape: BoxShape.circle,
                                ),
                                child: const Icon(
                                  Icons.send,
                                  size: 20,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (_showEmojiPicker)
                        SizedBox(
                          height: 250,
                          child: EmojiPicker(
                            onEmojiSelected: _onEmojiSelected,
                            onBackspacePressed: _onBackspacePressed,
                            config: Config(
                              emojiViewConfig: EmojiViewConfig(
                                emojiSizeMax: 32,
                                verticalSpacing: 0,
                                horizontalSpacing: 0,
                                gridPadding: EdgeInsets.zero,
                                recentsLimit: 28,
                                noRecents: const Text(
                                  'No Recents',
                                  style: TextStyle(
                                      fontSize: 20, color: Colors.black26),
                                  textAlign: TextAlign.center,
                                ),
                                backgroundColor: const Color(0xFF0F0F1E),
                                columns: 7,
                              ),
                              categoryViewConfig: CategoryViewConfig(
                                initCategory: Category.RECENT,
                                indicatorColor: const Color(0xFF9333EA),
                                iconColor: Colors.grey,
                                iconColorSelected: const Color(0xFF9333EA),
                                backspaceColor: const Color(0xFF9333EA),
                                tabIndicatorAnimDuration: kTabScrollDuration,
                                categoryIcons: const CategoryIcons(),
                              ),
                              skinToneConfig: const SkinToneConfig(
                                enabled: true,
                                dialogBackgroundColor: Colors.white,
                                indicatorColor: Colors.grey,
                              ),
                              bottomActionBarConfig:
                                  const BottomActionBarConfig(
                                enabled: false,
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildDrawer() {
    return Drawer(
      backgroundColor: const Color(0xFF1A0B2E),
      child: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 24.0),
              child: Center(
                child: Text(
                  'TwinGenie',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 28,
                    fontWeight: FontWeight.bold,
                    letterSpacing: 1.2,
                  ),
                ),
              ),
            ),

            // Navigation Items
            ListTile(
              leading:
                  const Icon(Icons.self_improvement, color: Colors.white70),
              title: const Text('Life Coach',
                  style: TextStyle(color: Colors.white)),
              onTap: () {
                Navigator.pop(context);
                Navigator.pushNamed(context, '/life-coach');
              },
            ),
            ListTile(
              leading: const Icon(Icons.notifications_outlined,
                  color: Colors.white70),
              title: const Text('Notifications',
                  style: TextStyle(color: Colors.white)),
              onTap: () {
                Navigator.pop(context);
                Navigator.pushNamed(context, '/notifications');
              },
            ),
            ListTile(
              leading: const Icon(Icons.insights, color: Colors.white70),
              title:
                  const Text('Insights', style: TextStyle(color: Colors.white)),
              onTap: () {
                Navigator.pop(context);
                Navigator.pushNamed(context, '/insights');
              },
            ),
            ListTile(
              leading: const Icon(Icons.timeline, color: Colors.white70),
              title: const Text('Memory Timeline',
                  style: TextStyle(color: Colors.white)),
              onTap: () {
                Navigator.pop(context);
                Navigator.pushNamed(context, '/memory-timeline');
              },
            ),
            ListTile(
              leading:
                  const Icon(Icons.privacy_tip_outlined, color: Colors.white70),
              title: const Text('Privacy & Terms',
                  style: TextStyle(color: Colors.white)),
              onTap: () {
                Navigator.pop(context);
                Navigator.pushNamed(context, '/privacy');
              },
            ),

            const Divider(color: Colors.white12, height: 32),

            Padding(
              padding: const EdgeInsets.only(left: 16.0, bottom: 8.0),
              child: Row(
                children: [
                  const Icon(Icons.history, color: Colors.white),
                  const SizedBox(width: 12),
                  const Text(
                    'History',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 20,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16.0),
              child: ElevatedButton(
                onPressed: () {
                  Navigator.pop(context); // Close drawer
                  _createNewChat();
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF9333EA),
                  foregroundColor: Colors.white,
                  minimumSize: const Size(double.infinity, 45),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                child: const Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(Icons.add, color: Colors.white),
                    SizedBox(width: 8),
                    Text(
                      'New Chat',
                      style: TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),
            Expanded(
              child: ListView.builder(
                itemCount: _conversations.length,
                itemBuilder: (context, index) {
                  final conv = _conversations[index];
                  final isSelected = conv['id'] == _currentConversationId;

                  return ListTile(
                    selected: isSelected,
                    selectedTileColor: Colors.white.withOpacity(0.1),
                    leading: const Icon(Icons.chat_bubble_outline,
                        color: Colors.white70),
                    title: Text(
                      conv['title'] ?? 'New Chat',
                      style: TextStyle(
                        color: isSelected ? Colors.white : Colors.white70,
                        fontWeight:
                            isSelected ? FontWeight.bold : FontWeight.normal,
                      ),
                    ),
                    trailing: IconButton(
                      icon: const Icon(Icons.delete_outline,
                          color: Colors.white30, size: 20),
                      onPressed: () => _deleteConversation(conv['id']),
                    ),
                    onTap: () {
                      Navigator.pop(context); // Close drawer
                      _selectConversation(conv['id']);
                    },
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMessageBubble(ChatMessage message) {
    final isUser = message.sender == 'user';

    return Align(
      alignment: isUser ? Alignment.centerRight : Alignment.centerLeft,
      child: Column(
        crossAxisAlignment:
            isUser ? CrossAxisAlignment.end : CrossAxisAlignment.start,
        children: [
          GestureDetector(
            onLongPress: !isUser ? () => _shareMessage(message.message) : null,
            child: Container(
              margin: const EdgeInsets.only(bottom: 4),
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              constraints: BoxConstraints(
                maxWidth: MediaQuery.of(context).size.width * 0.75,
              ),
              decoration: BoxDecoration(
                gradient: isUser
                    ? const LinearGradient(
                        colors: [Color(0xFF9333EA), Color(0xFFEC4899)],
                      )
                    : null,
                color: isUser ? null : Colors.white,
                borderRadius: BorderRadius.only(
                  topLeft: const Radius.circular(20),
                  topRight: const Radius.circular(20),
                  bottomLeft: Radius.circular(isUser ? 20 : 4),
                  bottomRight: Radius.circular(isUser ? 4 : 20),
                ),
                boxShadow: isUser
                    ? []
                    : [
                        BoxShadow(
                          color: Colors.black.withOpacity(0.05),
                          blurRadius: 5,
                          offset: const Offset(0, 2),
                        ),
                      ],
              ),
              child: MarkdownBody(
                data: message.message,
                styleSheet: MarkdownStyleSheet(
                  p: TextStyle(
                    fontSize: 16,
                    color: isUser ? Colors.white : Colors.black87,
                    height: 1.4,
                  ),
                  code: TextStyle(
                    backgroundColor: isUser
                        ? Colors.black.withOpacity(0.2)
                        : Colors.grey[200],
                    color: isUser ? Colors.white : Colors.purple,
                    fontFamily: 'monospace',
                  ),
                  codeblockDecoration: BoxDecoration(
                    color: isUser
                        ? Colors.black.withOpacity(0.2)
                        : Colors.grey[100],
                    borderRadius: BorderRadius.circular(8),
                  ),
                ),
              ),
            ),
          ),
          if (message.audioUrl != null)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: AudioMessageBubble(
                audioUrl: message.audioUrl!,
                isUser: isUser,
              ),
            ),
          Padding(
            padding: const EdgeInsets.only(bottom: 12, left: 4, right: 4),
            child: Text(
              _formatTime(message.createdAt),
              style: TextStyle(
                fontSize: 10,
                color: Colors.white.withOpacity(0.4),
              ),
            ),
          ),
        ],
      ),
    );
  }

  void _shareMessage(String message) {
    // Truncate very long messages for clean sharing
    final shareText =
        message.length > 500 ? '${message.substring(0, 500)}...' : message;

    Share.share(
      '"$shareText"\n\n— My AI Twin on TwinGenie (Take the 30s Mirror Test)\nhttps://www.twingenie.app/test?utm_source=chat_share',
    );
  }

  Widget _buildLoadingBubble() {
    return Align(
      alignment: Alignment.centerLeft,
      child: Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: const BorderRadius.only(
            topLeft: Radius.circular(20),
            topRight: Radius.circular(20),
            bottomLeft: Radius.circular(4),
            bottomRight: Radius.circular(20),
          ),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.05),
              blurRadius: 5,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            _buildDot(0),
            const SizedBox(width: 4),
            _buildDot(1),
            const SizedBox(width: 4),
            _buildDot(2),
          ],
        ),
      ),
    );
  }

  Widget _buildDot(int index) {
    return Container(
      width: 8,
      height: 8,
      decoration: const BoxDecoration(
        color: Colors.grey,
        shape: BoxShape.circle,
      ),
    );
  }

  String _formatTime(DateTime time) {
    return '${time.hour.toString().padLeft(2, '0')}:${time.minute.toString().padLeft(2, '0')}';
  }

  Widget _buildProactiveGreeting() {
    if (!_starterPromptTracked) {
      _starterPromptTracked = true;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        _api.trackEvent('starter_prompt_shown');
      });
    }

    return SingleChildScrollView(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
      child: Container(
        padding: const EdgeInsets.all(22),
        decoration: BoxDecoration(
          color: const Color(0xFF1E1435).withOpacity(0.85),
          borderRadius: BorderRadius.circular(24),
          border: Border.all(
            color: const Color(0xFF9333EA).withOpacity(0.35),
            width: 1.5,
          ),
          boxShadow: [
            BoxShadow(
              color: const Color(0xFF9333EA).withOpacity(0.15),
              blurRadius: 24,
              spreadRadius: 2,
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 48,
                  height: 48,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: const LinearGradient(
                      colors: [Color(0xFF9333EA), Color(0xFF3B82F6)],
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: const Color(0xFF9333EA).withOpacity(0.4),
                        blurRadius: 12,
                      ),
                    ],
                  ),
                  child: const Center(
                    child: Icon(Icons.psychology, color: Colors.white, size: 28),
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Hey, I’m your AI Twin.',
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 20,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      if (_twinName.isNotEmpty && _twinName != 'Your Twin') ...[
                        const SizedBox(height: 2),
                        Text(
                          _twinName,
                          style: const TextStyle(
                            color: Color(0xFFC084FC),
                            fontSize: 13,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 18),
            const Text(
              "I've built your initial profile from the way you answered the questions.",
              style: TextStyle(
                color: Colors.white70,
                fontSize: 14.5,
                height: 1.5,
              ),
            ),
            const SizedBox(height: 20),
            const Text(
              'What would you like to explore first?',
              style: TextStyle(
                color: Colors.white,
                fontSize: 15,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 14),
            _buildStarterActionChip(
              icon: Icons.chat_bubble_outline_rounded,
              label: "Tell me what's on my mind",
              color: const Color(0xFF9333EA),
              onTap: () {
                _api.trackEvent('starter_prompt_clicked', {'variant': 'reflection'});
                _sendMessage("Tell me what's on my mind based on my personality", 'reflection');
              },
            ),
            const SizedBox(height: 10),
            _buildStarterActionChip(
              icon: Icons.auto_awesome_rounded,
              label: "Show me my personality",
              color: const Color(0xFF3B82F6),
              onTap: () {
                _api.trackEvent('starter_prompt_clicked', {'variant': 'personality'});
                _sendMessage("Show me my personality summary and what you know about me", 'personality');
              },
            ),
            const SizedBox(height: 10),
            _buildStarterActionChip(
              icon: Icons.hourglass_top_rounded,
              label: "Talk to Future Twin",
              color: const Color(0xFFF59E0B),
              onTap: () {
                _api.trackEvent('starter_prompt_clicked', {'variant': 'future'});
                setState(() {
                  _currentMode = 'future';
                });
                _sendMessage("Hey Future Twin, what advice do you have for me right now?", 'future');
              },
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStarterActionChip({
    required IconData icon,
    required String label,
    required Color color,
    required VoidCallback onTap,
  }) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
          decoration: BoxDecoration(
            color: Colors.white.withOpacity(0.06),
            borderRadius: BorderRadius.circular(14),
            border: Border.all(
              color: color.withOpacity(0.35),
              width: 1.2,
            ),
          ),
          child: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(6),
                decoration: BoxDecoration(
                  color: color.withOpacity(0.2),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Icon(icon, color: Colors.white, size: 18),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  label,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 14.5,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ),
              Icon(Icons.arrow_forward_ios_rounded,
                  color: Colors.white.withOpacity(0.4), size: 14),
            ],
          ),
        ),
      ),
    );
  }

  @override
  void dispose() {
    _messageController.removeListener(_onMessageChanged);
    _messageController.dispose();
    _scrollController.dispose();
    _focusNode.dispose();
    super.dispose();
  }
}
