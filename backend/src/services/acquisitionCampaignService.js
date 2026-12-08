import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import logger from '../config/logger.js';
import supabaseAdmin from '../config/supabase.js';
import { executeOutreachTick } from './outreachRunner.js';
import { eligibleBuyers } from './acquisitionBuyerPolicy.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STATE_FILE_PATH = path.join(__dirname, '../../logs/acquisition_campaign_state.json');

/**
 * Strict North Star Business Hours check (Eastern Time, 9:00 AM - 5:00 PM, Mon-Fri)
 * Ensures emails are only dispatched when executives and M&A decision makers are at their desks.
 */
function isNorthStarBusinessHours() {
    try {
        const formatter = new Intl.DateTimeFormat('en-US', {
            timeZone: 'America/New_York',
            hour: 'numeric',
            hour12: false,
            weekday: 'short'
        });
        const parts = formatter.formatToParts(new Date());

        let hourStr = '';
        let weekdayStr = '';
        for (const part of parts) {
            if (part.type === 'hour') hourStr = part.value;
            if (part.type === 'weekday') weekdayStr = part.value;
        }

        const hour = parseInt(hourStr, 10);
        const isWeekend = weekdayStr === 'Sat' || weekdayStr === 'Sun';
        const isHours = hour >= 9 && hour < 17 && !isWeekend;

        return {
            isHours,
            reason: `Eastern Time: ${weekdayStr} ${hour}:00 (Target window: Mon-Fri 9:00-17:00 EST)`
        };
    } catch (e) {
        return { isHours: true, reason: `Intl fallback (${e.message})` };
    }
}

class AcquisitionCampaignService {
    constructor() {
        this.dailyLimit = 8;
        this.minIntervalMinutes = 45;
        this.senderEmail = process.env.ACQUISITION_FROM_EMAIL || 'Ashwani Kumar <ashwani@mail.twingenie.app>';
        this.replyTo = process.env.ACQUISITION_REPLY_TO || 'ashwani@twingenie.app';
        this.state = this._loadState();
    }

    _loadState() {
        try {
            if (fs.existsSync(STATE_FILE_PATH)) {
                const raw = fs.readFileSync(STATE_FILE_PATH, 'utf8');
                const state = JSON.parse(raw);
                return {
                    lastSentDate: state.lastSentDate || null,
                    sentToday: typeof state.sentToday === 'number' ? state.sentToday : 0,
                    lastSentTimestamp: state.lastSentTimestamp || null,
                    queue: Array.isArray(state.queue) ? state.queue : [],
                    history: Array.isArray(state.history) ? state.history : []
                };
            }
        } catch (e) {
            logger.warn(`[CAMPAIGN] Could not load state: ${e.message}. Initializing fresh state.`);
        }

        return {
            lastSentDate: null,
            sentToday: 0,
            lastSentTimestamp: null,
            queue: [],
            history: []
        };
    }

    _saveState() {
        try {
            const dir = path.dirname(STATE_FILE_PATH);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(STATE_FILE_PATH, JSON.stringify(this.state, null, 2), 'utf8');
        } catch (e) {
            logger.error(`[CAMPAIGN] Failed to persist state: ${e.message}`);
        }
    }

    _refreshDailyQuota() {
        const todayStr = new Date().toISOString().slice(0, 10);
        if (this.state.lastSentDate !== todayStr) {
            this.state.sentToday = 0;
            this.state.lastSentDate = todayStr;
            this._saveState();
        }
    }

    async getStatus() {
        const date = new Date().toISOString().slice(0, 10);
        const base = {
            campaignEnabled: process.env.CAMPAIGN_AUTORUN !== 'false',
            businessHours: isNorthStarBusinessHours(),
            recipientPolicy: 'named_decision_maker_personal_email_opt_in',
            senderEmail: this.senderEmail,
            replyTo: this.replyTo,
            dailyLimit: this.dailyLimit
        };
        try {
            const [pending, history, today] = await Promise.all([
                eligibleBuyers(),
                supabaseAdmin.from('outreach_campaign_leads')
                    .select('organization,recipient_name,status,sent_at,resend_id', { count: 'exact' })
                    .eq('campaign_type', 'acquisition')
                    .not('resend_id', 'is', null)
                    .not('sent_at', 'is', null)
                    .order('sent_at', { ascending: false })
                    .limit(3),
                supabaseAdmin.from('outreach_campaign_leads')
                    .select('id', { count: 'exact', head: true })
                    .eq('campaign_type', 'acquisition')
                    .not('resend_id', 'is', null)
                    .gte('sent_at', `${date}T00:00:00Z`)
            ]);
            const error = history.error || today.error;
            if (error) throw error;

            const next = pending[0];
            const recentSent = (history.data || []).map(row => ({
                company: row.organization,
                recipientName: row.recipient_name,
                status: row.status,
                sentAt: row.sent_at,
                resendId: row.resend_id
            }));
            return {
                ...base,
                queueAvailable: true,
                sentToday: today.count,
                lastSentTimestamp: recentSent[0]?.sentAt || null,
                pendingInQueue: pending.length,
                totalSentHistory: history.count,
                nextUp: next ? { company: next.organization, recipientName: next.recipient_name, attempts: next.attempts } : null,
                recentSent
            };
        } catch (error) {
            logger.warn(`[CAMPAIGN] Could not read the acquisition queue: ${error.message}`);
            return {
                ...base,
                queueAvailable: false,
                sentToday: null,
                lastSentTimestamp: null,
                pendingInQueue: null,
                totalSentHistory: null,
                nextUp: null,
                recentSent: []
            };
        }
    }

    /**
     * Executes one scheduled pitch to the next acquirer in line.
     * Respects business hours, daily limits, and 45-minute cooling intervals.
     * Reads acquisition leads with email opt-in from Supabase.
     */
    async executeTick(force = false) {
        return executeOutreachTick({
            campaignType: 'acquisition',
            logPrefix: '[CAMPAIGN]',
            autorunEnvVar: 'CAMPAIGN_AUTORUN',
            forceEnvVar: 'FORCE_CAMPAIGN_SEND',
            isBusinessHoursFn: isNorthStarBusinessHours,
            service: this,
            footerNote:
                "TwinGenie (https://twingenie.app) • Direct founder correspondence • If you prefer not to receive acquisition opportunities, reply with 'unsubscribe' to be permanently excluded.",
            resendTagType: 'acquisition-outreach',
            organizationTagKey: 'company',
            force,
        });
    }
}

export const acquisitionCampaignService = new AcquisitionCampaignService();
export default acquisitionCampaignService;
