import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../services/api_service.dart';
import '../services/auth_service.dart';
import 'program_detail_screen.dart';
import 'package:timeago/timeago.dart' as timeago;

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  final ApiService _apiService = ApiService();
  List<dynamic> _notifications = [];
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _loadNotifications();
  }

  Future<void> _loadNotifications() async {
    try {
      final authService = Provider.of<AuthService>(context, listen: false);
      final token = authService.getAccessToken();
      
      // Skip API call if not authenticated
      if (token == null) {
        setState(() => _isLoading = false);
        return;
      }
      
      _apiService.setToken(token);
      
      final notifications = await _apiService.getNotifications();
      setState(() {
        _notifications = notifications;
        _isLoading = false;
      });
    } catch (e) {
      setState(() => _isLoading = false);
      // Don't show error for empty notifications, just log
      print('Error loading notifications: $e');
    }
  }

  Future<void> _markAsRead(String id, int index) async {
    try {
      await _apiService.markNotificationRead(id);
      if (mounted && index < _notifications.length) {
        setState(() {
          _notifications[index]['is_read'] = true;
        });
      }
    } catch (e) {
      print('Error marking read: $e');
    }
  }

  Future<void> _deleteNotification(String id, int index, dynamic deletedItem) async {
    setState(() {
      _notifications.removeAt(index);
    });
    try {
      await _apiService.deleteNotification(id);
    } catch (e) {
      if (mounted) {
        setState(() {
          _notifications.insert(index.clamp(0, _notifications.length), deletedItem);
        });
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Failed to delete notification')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Notifications'),
        backgroundColor: Colors.transparent,
        foregroundColor: Colors.white,
        elevation: 0,
      ),
      extendBodyBehindAppBar: true,
      body: Container(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              Colors.blue.shade900,
              Colors.purple.shade900,
            ],
          ),
        ),
        child: _isLoading
            ? const Center(child: CircularProgressIndicator())
            : _notifications.isEmpty
                ? Center(
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(
                          Icons.notifications_off_outlined,
                          size: 64,
                          color: Colors.white.withOpacity(0.5),
                        ),
                        const SizedBox(height: 16),
                        Text(
                          'No notifications yet',
                          style: TextStyle(
                            color: Colors.white.withOpacity(0.7),
                            fontSize: 16,
                          ),
                        ),
                      ],
                    ),
                  )
                : ListView.builder(
                    padding: const EdgeInsets.fromLTRB(16, 100, 16, 16),
                    itemCount: _notifications.length,
                    itemBuilder: (context, index) {
                      final notification = _notifications[index];
                      final isRead = notification['is_read'] == true;
                      
                      return Dismissible(
                        key: Key(notification['id']),
                        background: Container(
                          color: Colors.red,
                          alignment: Alignment.centerRight,
                          padding: const EdgeInsets.only(right: 20),
                          child: const Icon(Icons.delete, color: Colors.white),
                        ),
                        onDismissed: (direction) {
                          _deleteNotification(notification['id'].toString(), index, notification);
                        },
                        child: Card(
                          margin: const EdgeInsets.only(bottom: 12),
                          color: isRead 
                              ? Colors.white.withOpacity(0.05) 
                              : Colors.blue.withOpacity(0.2),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: ListTile(
                            contentPadding: const EdgeInsets.all(16),
                            leading: Container(
                              padding: const EdgeInsets.all(8),
                              decoration: BoxDecoration(
                                color: Colors.white.withOpacity(0.1),
                                shape: BoxShape.circle,
                              ),
                              child: Icon(
                                _getIconForType(notification['type']),
                                color: Colors.white,
                              ),
                            ),
                            title: Text(
                              notification['title'],
                              style: TextStyle(
                                color: Colors.white,
                                fontWeight: isRead ? FontWeight.normal : FontWeight.bold,
                              ),
                            ),
                            subtitle: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const SizedBox(height: 4),
                                Text(
                                  notification['body'],
                                  style: TextStyle(
                                    color: Colors.white.withOpacity(0.8),
                                  ),
                                ),
                                const SizedBox(height: 8),
                                Text(
                                  timeago.format(DateTime.parse(notification['created_at'])),
                                  style: TextStyle(
                                    color: Colors.white.withOpacity(0.5),
                                    fontSize: 12,
                                  ),
                                ),
                              ],
                            ),
                            onTap: () {
                              if (!isRead) {
                                _markAsRead(notification['id'], index);
                              }
                              _openNotificationTarget(notification);
                            },
                          ),
                        ),
                      );
                    },
                  ),
      ),
    );
  }

  void _openNotificationTarget(dynamic notification) {
    final data = notification is Map ? notification['data'] : null;
    final type = notification is Map ? notification['type']?.toString() : null;
    final dataMap = data is Map ? data : const {};

    final programId = dataMap['programId']?.toString();
    final programTitle = dataMap['programTitle']?.toString();
    if (programId != null && programId.isNotEmpty) {
      Navigator.push(
        context,
        MaterialPageRoute(
          builder: (context) => ProgramDetailScreen(
            programId: programId,
            title: (programTitle != null && programTitle.isNotEmpty)
                ? programTitle
                : 'Life Coach Program',
          ),
        ),
      );
      return;
    }

    final action = dataMap['action']?.toString();
    final route = dataMap['route']?.toString();

    const allowedRoutes = {
      '/life-coach',
      '/daily-challenges',
      '/achievements',
      '/insights',
      '/growth-story',
      '/growth-circles',
      '/profile',
      '/chat',
    };

    if (route != null && allowedRoutes.contains(route)) {
      if (route == '/chat') {
        Navigator.pushNamed(context, '/chat');
      } else {
        Navigator.pushNamed(context, route);
      }
      return;
    }

    if (action == 'life_coach' || type == 'life_coach_recommendation' || type == 'coaching_session' || type == 'coach') {
      Navigator.pushNamed(context, '/life-coach');
    } else if (action == 'daily_challenges' || type == 'daily_challenge') {
      Navigator.pushNamed(context, '/daily-challenges');
    } else if (action == 'growth_story' || type == 'mood_checkin') {
      Navigator.pushNamed(context, '/growth-story');
    } else if (action == 'insights' || type == 'weekly_insight') {
      Navigator.pushNamed(context, '/insights');
    } else if (action == 'growth_circles' || type == 'growth_circle') {
      Navigator.pushNamed(context, '/growth-circles');
    } else if (type == 'achievement') {
      Navigator.pushNamed(context, '/achievements');
    } else if (action == 'profile' || type == 'motivation_card') {
      Navigator.pushNamed(context, '/profile');
    } else if (action == 'chat' || type == 'proactive_message' || type == 'smart_reminder' || type == 'twin_ready_reminder') {
      Navigator.pop(context);
    }
  }

  IconData _getIconForType(String? type) {
    switch (type) {
      case 'smart_reminder':
        return Icons.lightbulb_outline;
      case 'life_coach_recommendation':
      case 'coaching_session':
      case 'coach':
        return Icons.self_improvement;
      case 'daily_challenge':
        return Icons.flag_outlined;
      case 'mood_checkin':
        return Icons.mood_outlined;
      case 'weekly_insight':
        return Icons.insights_outlined;
      case 'motivation_card':
        return Icons.auto_awesome;
      case 'growth_circle':
        return Icons.groups_outlined;
      case 'achievement':
        return Icons.emoji_events_outlined;
      default:
        return Icons.notifications_outlined;
    }
  }
}
