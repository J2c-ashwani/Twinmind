import { supabaseAdmin } from '../config/supabase.js';
import aiService from './aiService.js';
import pushNotificationService from './pushNotificationService.js';
import logger from '../config/logger.js';
import { extractAiText } from './../utils/aiHelpers.js';
import { forEachPage } from '../utils/supabasePagination.js';
import { isEffectivePro } from '../middleware/subscriptionMiddleware.js';
import { pickFeatureNotification } from './featureRecommendationService.js';

/**
 * Reminder Service - Generates smart, context-aware reminders
 */

/**
 * Generate smart reminders for active users
 * This is intended to be run by a cron job
 */
export async function generateSmartReminders() {
    try {
        logger.info('Starting smart reminder generation for all users...');

        // 1. Get candidate users: push-enabled devices or recently active chatters (last 30d)
        const allUserIds = new Set();
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
        await Promise.all([
            forEachPage(
                () => supabaseAdmin.from('push_device_tokens').select('user_id').eq('enabled', true).order('user_id', { ascending: true }),
                (rows) => rows.forEach((t) => t.user_id && allUserIds.add(t.user_id))
            ),
            forEachPage(
                () => supabaseAdmin.from('chat_history').select('user_id').eq('sender', 'user').gte('created_at', thirtyDaysAgo).order('created_at', { ascending: false }),
                (rows) => rows.forEach((c) => c.user_id && allUserIds.add(c.user_id))
            ),
        ]);

        logger.info(`Found ${allUserIds.size} total registered/token users for reminders.`);

        // 2. Fetch recent chat history authored by users (exclude seeded AI opening messages)
        const { data: recentChats } = await supabaseAdmin
            .from('chat_history')
            .select('user_id, created_at, message')
            .eq('sender', 'user')
            .order('created_at', { ascending: false })
            .limit(500);

        // Group by user
        const userChats = {};
        if (recentChats) {
            recentChats.forEach(chat => {
                if (!userChats[chat.user_id]) {
                    userChats[chat.user_id] = [];
                }
                // Keep only last 10 messages for context
                if (userChats[chat.user_id].length < 10) {
                    userChats[chat.user_id].push(chat.message);
                }
            });
        }

        // 3. Process every user - both active chatters and unengaged users
        for (const userId of allUserIds) {
            await processUserForReminders(userId, userChats[userId] || []);
        }

        logger.info('Smart reminder generation complete for all users.');
    } catch (error) {
        logger.error('Error generating smart reminders:', error);
    }
}

/**
 * Analyze user chat history and generate a smart chat OR feature/Life Coach reminder.
 */
async function processUserForReminders(userId, recentMessages = []) {
    try {
        const twentyHoursAgo = new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString();
        const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

        // Check unified daily notification cooldown & recent feature notifications in last 7d
        const [{ data: recentAny }, { data: recentWeekNotifs }, { data: enabledTokens }] = await Promise.all([
            supabaseAdmin
                .from('notifications')
                .select('id')
                .eq('user_id', userId)
                .gte('created_at', twentyHoursAgo)
                .limit(1),
            supabaseAdmin
                .from('notifications')
                .select('type, created_at')
                .eq('user_id', userId)
                .gte('created_at', sevenDaysAgo)
                .order('created_at', { ascending: false }),
            supabaseAdmin
                .from('push_device_tokens')
                .select('token')
                .eq('user_id', userId)
                .eq('enabled', true),
        ]);

        if (recentAny && recentAny.length > 0) {
            return;
        }

        if (!enabledTokens || enabledTokens.length === 0) {
            // User has no valid, enabled push token — skip push/notification spam
            return;
        }

        let reminderTitle = 'TwinGenie Check-in';
        let reminderMessage;
        let notificationType = 'smart_reminder';
        let notificationData = { action: 'chat', type: 'smart_reminder' };

        // For unengaged users (0 recent messages), send a respectful, low-frequency invitation
        if (!recentMessages || recentMessages.length === 0) {
            const recentNudge = (recentWeekNotifs || []).filter((n) => n.type === 'twin_ready_reminder');
            if (recentNudge.length > 0) {
                return;
            }

            reminderTitle = 'Your Twin is ready';
            reminderMessage = "You can start your first conversation whenever you're ready.";
            notificationType = 'twin_ready_reminder';
            notificationData = { action: 'chat', type: notificationType, route: '/chat' };
        } else {
            const recentNotifTypes = (recentWeekNotifs || []).map((n) => n.type).filter(Boolean);
            const [progressRes, subRes, recentMetricsRes, circleRes] = await Promise.all([
                supabaseAdmin.from('user_program_progress').select('program_id').eq('user_id', userId),
                supabaseAdmin.from('subscriptions').select('*').eq('user_id', userId).maybeSingle(),
                supabaseAdmin
                    .from('metric_events')
                    .select('event_type')
                    .eq('user_id', userId)
                    .in('event_type', ['mood_checkin', 'challenge_completed'])
                    .gte('created_at', sevenDaysAgo),
                supabaseAdmin
                    .from('circle_members')
                    .select('id')
                    .eq('user_id', userId)
                    .eq('is_active', true)
                    .limit(1),
            ]);

            const startedProgramIds = (progressRes.data || []).map((r) => r.program_id);
            const isPro = isEffectivePro(subRes.data);
            const recentMetricTypes = new Set((recentMetricsRes.data || []).map((m) => m.event_type));
            const featureRec = pickFeatureNotification({
                recentMessages,
                startedProgramIds,
                isPro,
                recentNotifTypes,
                hasLoggedMoodRecently: recentMetricTypes.has('mood_checkin'),
                hasCompletedChallengeRecently: recentMetricTypes.has('challenge_completed'),
                hasCircle: (circleRes.data || []).length > 0,
                messageCount: recentMessages.length,
            });

            const sentSmartReminderRecently = recentNotifTypes.includes('smart_reminder');
            const shouldPreferFeature =
                featureRec &&
                (featureRec.type === 'life_coach_recommendation' || sentSmartReminderRecently);

            if (shouldPreferFeature) {
                reminderTitle = featureRec.title;
                reminderMessage = featureRec.body;
                notificationType = featureRec.type;
                notificationData = featureRec.data;
            } else {
                // Contextual AI chat check-in
                const context = recentMessages.slice().reverse().join('\nUser: ');

                const systemPrompt = `
You are a thoughtful AI companion. Analyze the user's recent chat history and decide if a check-in is needed.
If the user mentioned a specific event (interview, date, meeting), feeling (sad, stressed, happy), or goal, generate a short, friendly check-in message.

Example 1 (User mentioned interview): "Hey! How did that interview go today? I've been thinking about you."
Example 2 (User was sad): "Just checking in - how are you feeling today? Sending you some positive vibes."
Example 3 (No specific context): "Hope you're having a great day! I'm here if you want to chat."

Output ONLY the message text. Keep it under 15 words.
`;

                try {
                    const aiResponse = await aiService.generateChatResponse({
                        userMessage: `Recent chat history:\n${context}\n\nGenerate a check-in message:`,
                        systemPrompt,
                        taskType: 'reminders'
                    });

                    // Extract text safely — never send provider outage fallback string as a push reminder
                    reminderMessage = extractAiText(aiResponse) || "Hope you're having a great day! I'm here if you want to chat.";
                } catch (err) {
                    logger.warn(`AI reminder fallback for ${userId}: ${err.message}`);
                    reminderMessage = "Hope you're having a great day! I'm here if you want to chat.";
                }
            }
        }

        const cleanBody = (reminderMessage || "Your Twin is ready to chat with you today!").replace(/"/g, '').trim();

        // Save notification
        await supabaseAdmin
            .from('notifications')
            .insert({
                user_id: userId,
                title: reminderTitle,
                body: cleanBody,
                type: notificationType,
                data: notificationData
            });

        // Send Push Notification
        await pushNotificationService.sendPushNotification(
            userId,
            reminderTitle,
            cleanBody,
            notificationData
        );

        logger.info(`Generated reminder for user ${userId}: ${cleanBody}`);

    } catch (error) {
        logger.error(`Error processing reminders for user ${userId}:`, error);
    }
}

/**
 * Get notifications for a user
 */
export async function getUserNotifications(userId) {
    try {
        const { data, error } = await supabaseAdmin
            .from('notifications')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .limit(20);

        if (error) throw error;
        return data;
    } catch (error) {
        logger.error('Error fetching notifications:', error);
        throw error;
    }
}

/**
 * Mark notification as read (owner-scoped)
 */
export async function markAsRead(notificationId, userId) {
    try {
        if (!userId) throw new Error('userId is required');

        const { data, error } = await supabaseAdmin
            .from('notifications')
            .update({ is_read: true })
            .eq('id', notificationId)
            .eq('user_id', userId)
            .select('id')
            .maybeSingle();

        if (error) throw error;
        return Boolean(data);
    } catch (error) {
        logger.error('Error marking notification read:', error);
        throw error;
    }
}

/**
 * Delete notification (owner-scoped)
 */
export async function deleteNotification(notificationId, userId) {
    try {
        if (!userId) throw new Error('userId is required');

        const { data, error } = await supabaseAdmin
            .from('notifications')
            .delete()
            .eq('id', notificationId)
            .eq('user_id', userId)
            .select('id')
            .maybeSingle();

        if (error) throw error;
        return Boolean(data);
    } catch (error) {
        logger.error('Error deleting notification:', error);
        throw error;
    }
}

/**
 * Deregister push device token(s) on sign-out
 */
export async function deregisterDeviceToken(userId, token = null) {
    try {
        if (!userId) throw new Error('userId is required');

        let tokenQuery = supabaseAdmin
            .from('push_device_tokens')
            .update({
                enabled: false,
                disabled_at: new Date().toISOString(),
            })
            .eq('user_id', userId);

        if (token) {
            tokenQuery = tokenQuery.eq('token', token);
        }

        const { error: deviceError } = await tokenQuery;
        if (deviceError) {
            logger.warn('Could not update push_device_tokens on signout:', deviceError.message);
        }

        let userQuery = supabaseAdmin
            .from('users')
            .update({ fcm_token: null })
            .eq('id', userId);

        if (token) {
            userQuery = userQuery.eq('fcm_token', token);
        }

        const { error: userError } = await userQuery;
        if (userError) throw userError;

        logger.info(`Deregistered push device token for user ${userId}`);
    } catch (error) {
        logger.error('Error deregistering device token:', error);
        throw error;
    }
}

/**
 * Update user's device token for push notifications
 */
export async function updateDeviceToken(userId, token) {
    try {
        const { error } = await supabaseAdmin
            .from('users')
            .update({ fcm_token: token })
            .eq('id', userId);

        if (error) throw error;

        const { error: deviceTokenError } = await supabaseAdmin
            .from('push_device_tokens')
            .upsert({
                user_id: userId,
                token,
                platform: 'android',
                enabled: true,
                last_seen_at: new Date().toISOString(),
            }, { onConflict: 'token' });

        if (deviceTokenError) {
            logger.warn('Could not upsert push_device_tokens entry. Apply the push device token migration for multi-device push support.', deviceTokenError);
        }

        logger.info(`Updated device token for user ${userId}`);
    } catch (error) {
        logger.error('Error updating device token:', error);
        throw error;
    }
}

/**
 * Store a browser Web Push subscription separately from FCM tokens.
 */
export async function updateWebPushSubscription(userId, subscription) {
    try {
        const { error } = await supabaseAdmin
            .from('users')
            .update({
                web_push_subscription: subscription,
                push_provider: 'web_push',
            })
            .eq('id', userId);

        if (error) throw error;
        logger.info(`Updated web push subscription for user ${userId}`);
    } catch (error) {
        logger.error('Error updating web push subscription:', error);
        throw error;
    }
}

export default {
    generateSmartReminders,
    getUserNotifications,
    markAsRead,
    deleteNotification,
    updateDeviceToken,
    deregisterDeviceToken,
    updateWebPushSubscription,
};
