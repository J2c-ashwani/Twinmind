import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';

const API_URL = process.env.NEXT_PUBLIC_API_URL || (typeof window !== 'undefined' ? '' : 'https://twinmind-9l6x.onrender.com');

class ApiClient {
    private baseUrl: string;
    private token: string | null = null;
    private supabase = createClientComponentClient();

    constructor() {
        this.baseUrl = API_URL;
    }

    setToken(token: string | null) {
        this.token = token;
    }

    clearToken() {
        this.token = null;
    }

    public async getActiveToken(): Promise<string | null> {
        try {
            const { data } = await this.supabase.auth.getSession();
            if (data?.session?.access_token) {
                this.token = data.session.access_token;
                return this.token;
            }
            // Authoritative session absence: clear cached token immediately
            this.token = null;
            return null;
        } catch (e) {
            console.warn('Failed to auto-fetch token:', e);
            this.token = null;
            return null;
        }
    }

    private async request<T>(
        endpoint: string,
        options: RequestInit = {}
    ): Promise<T> {
        const activeToken = await this.getActiveToken();

        const headers: HeadersInit = {
            'Content-Type': 'application/json',
            ...(activeToken && { Authorization: `Bearer ${activeToken}` }),
            ...options.headers,
        };

        const response = await fetch(`${this.baseUrl}${endpoint}`, {
            ...options,
            headers,
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            const errorMessage = errorData.error || errorData.message || `API request failed (${response.status})`;
            throw new Error(errorMessage);
        }

        return response.json();
    }

    async getConversations() {
        return this.request('/api/conversations');
    }

    async createConversation(title?: string) {
        return this.request('/api/conversations', {
            method: 'POST',
            body: JSON.stringify({ title }),
        });
    }

    async getConversationMessages(id: string) {
        return this.request(`/api/conversations/${id}`);
    }

    async deleteConversation(id: string) {
        return this.request(`/api/conversations/${id}`, {
            method: 'DELETE',
        });
    }

    async sendVoiceMessage(conversationId: string | null, audioBlob: Blob, mode: string = 'normal') {
        const formData = new FormData();
        formData.append('audio', audioBlob, 'voice.webm');
        formData.append('mode', mode);
        if (conversationId) formData.append('conversationId', conversationId);

        const activeToken = await this.getActiveToken();

        const response = await fetch(`${this.baseUrl}/api/voice/message`, {
            method: 'POST',
            headers: {
                ...(activeToken && { Authorization: `Bearer ${activeToken}` }),
            },
            body: formData,
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to send voice message');
        }

        return response.json();
    }

    async sendMessage(conversationId: string | null, content: string, mode: string = 'normal') {
        return this.request('/api/chat/message', {
            method: 'POST',
            body: JSON.stringify({
                message: content,
                mode,
                conversation_id: conversationId
            }),
        });
    }

    async getChatHistory(limit?: number) {
        return this.request(`/api/chat/history?limit=${limit || 100}`);
    }

    async clearChatHistory() {
        return this.request('/api/chat/history', {
            method: 'DELETE',
        });
    }

    // Memory endpoints
    async getMemories(options?: { type?: string; limit?: number }) {
        const params = new URLSearchParams();
        if (options?.type && options.type !== 'all') {
            params.set('type', options.type);
        }
        if (typeof options?.limit === 'number' && Number.isFinite(options.limit)) {
            params.set('limit', String(options.limit));
        }
        const query = params.toString();
        return this.request(`/api/memory${query ? `?${query}` : ''}`);
    }

    async createMemory(data: {
        type: string;
        title: string;
        description: string;
        significance: number;
        tags?: string[];
    }) {
        return this.request('/api/memory', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    }

    async toggleMemoryFavorite(memoryId: string) {
        return this.request(`/api/memory/${memoryId}/favorite`, {
            method: 'POST',
            body: JSON.stringify({})
        });
    }


    // Life Coach endpoints
    async getLifeCoachPrograms() {
        return this.request('/api/life-coach/programs');
    }


    async startProgram(programId: string) {
        return this.request('/api/life-coach/start', {
            method: 'POST',
            body: JSON.stringify({ programId }),
        });
    }

    async getSession(programId: string) {
        return this.request(`/api/life-coach/session/${programId}`);
    }

    async sendSessionMessage(programId: string, message: string, history: any[]) {
        return this.request(`/api/life-coach/session/${programId}/message`, {
            method: 'POST',
            body: JSON.stringify({ message, history }),
        });
    }

    async completeSession(programId: string, notes: string) {
        return this.request(`/api/life-coach/session/${programId}/complete`, {
            method: 'POST',
            body: JSON.stringify({ notes }),
        });
    }

    // Notification endpoints
    async getNotifications() {
        return this.request('/api/notifications');
    }

    async markNotificationRead(id: string) {
        return this.request(`/api/notifications/${id}/read`, {
            method: 'POST',
            body: JSON.stringify({})
        });
    }

    // Insights endpoints
    async getWeeklyInsights() {
        return this.request('/api/insights/weekly');
    }

    async getMemoryTimeline(limit?: number) {
        return this.request(`/api/memory/timeline?limit=${limit || 50}`);
    }

    // Gamification endpoints
    async getGamificationStatus() {
        return this.request('/api/gamification/status');
    }

    async getAchievements() {
        return this.request('/api/gamification/achievements');
    }

    async getStreaks() {
        return this.request('/api/gamification/streaks');
    }

    async getLevel() {
        return this.request('/api/gamification/level');
    }

    // Daily endpoints
    async getDailyChallenges() {
        return this.request('/api/daily/challenges');
    }

    async completeChallenge(challengeId: string) {
        return this.request(`/api/daily/challenges/${challengeId}/complete`, {
            method: 'POST',
        });
    }

    async submitMoodCheckIn(mood: number, note?: string) {
        return this.request('/api/daily/mood', {
            method: 'POST',
            body: JSON.stringify({ mood, note }),
        });
    }

    async getMoodHistory(days?: number) {
        return this.request(`/api/daily/mood/history?limit=${days || 30}`);
    }

    // Additional Insights endpoints
    async getMonthlyInsights() {
        return this.request('/api/insights/monthly');
    }

    async getEvolutionTimeline(days?: number) {
        return this.request(`/api/insights/evolution?days=${days || 30}`);
    }

    // Referral endpoints
    async getReferralCode() {
        return this.request('/api/referral/code');
    }

    async getReferralStats() {
        return this.request('/api/referral/stats');
    }

    async submitReferral(code: string) {
        return this.request('/api/referral/submit', {
            method: 'POST',
            body: JSON.stringify({ code }),
        });
    }

    // Personality endpoints
    async getPersonalityQuestions() {
        return this.request('/api/personality/questions');
    }

    async submitPersonalityAnswers(answers: any[]) {
        return this.request('/api/personality/submit-answers', {
            method: 'POST',
            body: JSON.stringify({ answers }),
        });
    }

    async generatePersonality() {
        return this.request('/api/personality/generate', {
            method: 'POST',
        });
    }

    async getPersonalityProfile() {
        return this.request('/api/personality/profile');
    }

    async regeneratePersonality() {
        return this.request('/api/personality/regenerate', {
            method: 'POST',
        });
    }

    // Chat modes
    async getChatModes() {
        return this.request('/api/chat/modes');
    }

    // Memory list (in addition to existing memory endpoints)
    async getMemoryList() {
        return this.request('/api/memory/memories');
    }

    async getMemoryCount() {
        return this.request('/api/memory/count');
    }

    // Conversation update
    async updateConversationTitle(id: string, title: string) {
        return this.request(`/api/conversations/${id}`, {
            method: 'PATCH',
            body: JSON.stringify({ title }),
        });
    }

    // Subscription endpoints
    async getSubscriptionStatus() {
        return this.request('/api/subscription/status');
    }

    async getAdminAnalytics() {
        return this.request('/api/admin/analytics');
    }

    async createCheckoutSession(tier: string) {
        return this.request('/api/subscription/create-checkout', {
            method: 'POST',
            body: JSON.stringify({ tier }),
        });
    }

    async cancelSubscription() {
        return this.request('/api/subscription/cancel', {
            method: 'POST',
        });
    }

    // Pricing endpoints
    async getPricingPlans() {
        return this.request('/api/pricing/');
    }

    async getAllPricing() {
        return this.request('/api/pricing/all');
    }

    async comparePricing() {
        return this.request('/api/pricing/compare');
    }

    // Growth Circles
    async createCircle(name?: string) {
        return this.request('/api/circles', {
            method: 'POST',
            body: JSON.stringify({ name }),
        });
    }

    async getMyCircle() {
        return this.request('/api/circles/my');
    }

    async getCircleProgress(circleId: string) {
        return this.request(`/api/circles/${circleId}/progress`);
    }

    async createCircleInvitation(circleId: string, email?: string) {
        return this.request(`/api/circles/${circleId}/invite`, {
            method: 'POST',
            body: JSON.stringify({ email }),
        });
    }

    async joinCircle(code: string) {
        return this.request(`/api/circles/join/${code}`, {
            method: 'POST',
        });
    }

    async previewCircle(code: string) {
        return this.request(`/api/circles/preview/${code}`);
    }

    async leaveCircle(circleId: string) {
        return this.request(`/api/circles/${circleId}/leave`, {
            method: 'POST',
        });
    }

    async getCircleMilestones(circleId: string) {
        return this.request(`/api/circles/${circleId}/milestones`);
    }

    // Streak Freeze
    async getFreezeStatus() {
        return this.request('/api/gamification/freeze/status');
    }

    async purchaseStreakFreeze(purchaseType: 'xp' | 'premium' = 'xp') {
        return this.request('/api/gamification/freeze/purchase', {
            method: 'POST',
            body: JSON.stringify({ purchaseType }),
        });
    }

    // Motivation Cards
    async getWeeklyMotivationCard() {
        return this.request('/api/motivation-cards/weekly');
    }

    async getMotivationCardHistory(limit?: number) {
        return this.request(`/api/motivation-cards/history?limit=${limit || 10}`);
    }

    async generateMotivationCard() {
        return this.request('/api/motivation-cards/generate', {
            method: 'POST',
        });
    }

    async markCardShared(cardId: string, platform: string = 'native') {
        return this.request(`/api/motivation-cards/${cardId}/share`, {
            method: 'POST',
            body: JSON.stringify({ platform }),
        });
    }

    // Growth Story
    async getYearCalendar(year?: number) {
        const yearParam = year || new Date().getFullYear();
        return this.request(`/api/growth-story/calendar/${yearParam}`);
    }

    async getGrowthInsights(period: 'year' | 'month' | '90days' = 'year') {
        return this.request(`/api/growth-story/insights/${period}`);
    }

    // Twin Match (consent-based)
    async inviteTwinMatch(identifier: string) {
        return this.request('/api/twin-match/invite', {
            method: 'POST',
            body: JSON.stringify({ identifier }),
        });
    }

    async getTwinMatchInvitations() {
        return this.request('/api/twin-match/invitations');
    }

    async acceptTwinMatchInvitation(invitationId: string) {
        return this.request(`/api/twin-match/invitations/${invitationId}/accept`, {
            method: 'POST',
        });
    }

    async declineTwinMatchInvitation(invitationId: string) {
        return this.request(`/api/twin-match/invitations/${invitationId}/decline`, {
            method: 'POST',
        });
    }

    async revokeTwinMatch(matchId: string) {
        return this.request(`/api/twin-match/${matchId}`, {
            method: 'DELETE',
        });
    }

    async findUserForMatch(identifier: string) {
        return this.request('/api/twin-match/find', {
            method: 'POST',
            body: JSON.stringify({ identifier }),
        });
    }

    async compareTwins(identifier: string) {
        return this.request('/api/twin-match/compare', {
            method: 'POST',
            body: JSON.stringify({ identifier }),
        });
    }

    async getTwinMatch(matchId: string) {
        return this.request(`/api/twin-match/${matchId}`);
    }

    // Proactive messages
    async getProactiveMessages() {
        return this.request('/api/proactive/messages');
    }

    async markProactiveMessageRead(messageId: string) {
        return this.request(`/api/proactive/messages/${messageId}/read`, {
            method: 'POST',
        });
    }

    // Account & Data Deletion (Google Play Compliance)
    async deleteUserData(categories: string[]): Promise<{ success: boolean; deletedCategories: string[]; deletedVoiceFiles?: number }> {
        return this.request('/api/auth/data', {
            method: 'DELETE',
            body: JSON.stringify({ categories }),
        }) as Promise<{ success: boolean; deletedCategories: string[]; deletedVoiceFiles?: number }>;
    }

    async deleteAccount() {
        return this.request('/api/auth/account', {
            method: 'DELETE',
        });
    }
}

export const apiClient = new ApiClient();
