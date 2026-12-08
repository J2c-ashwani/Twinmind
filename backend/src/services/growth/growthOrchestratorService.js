import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import logger from '../../config/logger.js';
import contentGeneratorService, { cleanLinkedInHumanCaption } from './contentGeneratorService.js';
import mediaRendererService from './mediaRendererService.js';
import linkedinAdapter from './adapters/linkedinAdapter.js';
import instagramAdapter from './adapters/instagramAdapter.js';
import facebookAdapter from './adapters/facebookAdapter.js';
import youtubeAdapter from './adapters/youtubeAdapter.js';
import threadsAdapter from './adapters/threadsAdapter.js';
import publicationSlotService, { SlotStatus } from './publicationSlotService.js';
import approvedContentPackageService from './approvedContentPackageService.js';
import { supabaseAdmin } from '../../config/supabase.js';
import talkingReelService from './talkingReelService.js';
import { isTalkingEnabled } from './talkingReelCreativeService.js';
import { buildSocialPilotPackage } from './reelCreativeService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STATE_FILE_PATH = path.join(__dirname, '../../../logs/growth_orchestrator_state.json');

class GrowthOrchestratorService {
    constructor() {
        this.adapters = {
            linkedin: linkedinAdapter,
            instagram: instagramAdapter,
            facebook: facebookAdapter,
            youtube: youtubeAdapter,
            threads: threadsAdapter
        };
        this.state = this._loadState();
        // In-flight mutex locks to prevent race-condition duplicate posts
        this._publishingLocks = {
            facebook: false,
            linkedin: false,
            instagram: false,
            threads: false,
            youtube: false
        };
        // Short-term execution timestamps for debounce protection
        this._lastPublishedTimestamps = {
            facebook: 0,
            linkedin: 0,
            instagram: 0,
            threads: 0,
            youtube: 0
        };
        // A/B pair-matched experiment buckets
        this._matchedPairBuckets = {};
    }

    _loadState() {
        try {
            if (fs.existsSync(STATE_FILE_PATH)) {
                return JSON.parse(fs.readFileSync(STATE_FILE_PATH, 'utf8'));
            }
        } catch (e) {
            logger.warn('[GROWTH ORCHESTRATOR] Initializing fresh state file:', e.message);
        }

        const initial = {
            campaigns: [],
            posts: [],
            isPaused: false,
            lastRunTimestamp: null
        };
        this._saveState(initial);
        return initial;
    }

    _saveState(state = this.state) {
        try {
            const dir = path.dirname(STATE_FILE_PATH);
            if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
            fs.writeFileSync(STATE_FILE_PATH, JSON.stringify(state, null, 2), 'utf8');
        } catch (e) {
            logger.error('[GROWTH ORCHESTRATOR] Error writing state file:', e);
        }
    }

    /**
     * LinkedIn distribution policy: ZERO automated first-comment self-replies.
     * Per founder directive to maximize organic reach, LinkedIn posts always publish
     * with clean human-style copy and skip self-commenting (skipFirstComment: true).
     */
    getExperimentAssignment({ pillarId = 'pillar_1_psychology', format = 'carousel_pdf', themeId = 'daily', dayNumber = 0 } = {}) {
        const basePlayStore = 'https://play.google.com/store/apps/details?id=com.asmind.app';

        // Rollback check: if experiment v2 is explicitly disabled, revert to legacy UTM while STILL forbidding self-comments
        if (process.env.LINKEDIN_CONTENT_EXPERIMENT_V2 === 'false') {
            return {
                arm: 'legacy',
                includeCaptionLink: true,
                skipFirstComment: true,
                utmLink: basePlayStore,
                firstComment: null,
                bucketKey: 'legacy',
                sampleStatus: 'legacy_production'
            };
        }

        const bucketKey = `${pillarId}:${format}`;
        if (!this._matchedPairBuckets) {
            this._matchedPairBuckets = {};
        }

        let bucketCount = this._matchedPairBuckets[bucketKey];
        if (typeof bucketCount !== 'number') {
            const historicalInBucket = (this.state?.posts || []).filter(p =>
                p.platform === 'linkedin' &&
                p.experiment?.matchedPairBucket === bucketKey
            ).length;
            bucketCount = historicalInBucket;
        }
        this._matchedPairBuckets[bucketKey] = bucketCount + 1;

        const arm = 'arm_a_caption';
        const medium = 'post_caption';
        const referrerParams = `utm_source=linkedin&utm_medium=${medium}&utm_campaign=${pillarId}&utm_content=${themeId}`;
        const utmLink = `${basePlayStore}&referrer=${encodeURIComponent(referrerParams)}`;

        return {
            arm,
            bucketKey,
            bucketCount,
            includeCaptionLink: true,
            skipFirstComment: true,
            utmLink,
            firstComment: null,
            sampleStatus: 'reach_optimized_no_comment'
        };
    }

    isSystemPaused() {
        return (
            Boolean(this.state?.isPaused) ||
            process.env.GROWTH_AUTORUN === 'false' ||
            process.env.GROWTH_SYSTEM_PAUSED === 'true'
        );
    }

    async getSystemStatus() {
        const adapterHealth = {};
        for (const [name, adapter] of Object.entries(this.adapters)) {
            adapterHealth[name] = await adapter.getHealthStatus();
        }

        const scheduledCount = this.state.posts.filter(p => p.status === 'scheduled').length;
        const publishedCount = this.state.posts.filter(p => p.status === 'published').length;
        const failedCount = this.state.posts.filter(p => p.status === 'failed').length;

        return {
            contentEngine:{version:isTalkingEnabled()?'talking_reels_v1':'companion_daily_v3',renderer:isTalkingEnabled()?'gemini-omni-1.2-flash':'companion_cinema',rendererResourcePolicy:'serial_low_memory_v2',renderWorkerTimeoutSeconds:600,asyncRenderPreview:true,dailyWriting:'Groq/Gemini with reviewed fallback',artwork:'daily generated talking scenes with transcript and visual review',dailyImageApiEnabled:false,linkedinFormats:{Monday:'video',Tuesday:'carousel_pdf',Wednesday:'text',Thursday:'carousel_pdf',Friday:'video',Saturday:'video',Sunday:'carousel_pdf'},linkedinSelfComments:false,talkingReels:{enabled:isTalkingEnabled(),googleCredentialConfigured:await talkingReelService.credentialsConfigured(),formatsPerWeek:7,videoGenerationCapPerDayUsd:2.2,estimatedTotalCapUsd:1500,creditExpiryDate:'2027-11-13'}},
            isPaused: this.isSystemPaused(),
            adapters: adapterHealth,
            queueSummary: {
                totalCampaigns: this.state.campaigns.length,
                scheduled: scheduledCount,
                published: publishedCount,
                failed: failedCount
            },
            recentPosts: this.state.posts.slice(-10)
        };
    }

    /**
     * Legacy queue generator - deprecated in favor of dedicated daily broadcasts
     */
    async generateAndQueueDailyCampaign(themeId = null) {
        logger.info('[GROWTH ORCHESTRATOR] generateAndQueueDailyCampaign called (queue is deprecated, broadcasts are direct).');
        return {
            action: 'deprecated',
            message: 'Queue auto-generation is deprecated in favor of direct dedicated broadcasts.'
        };
    }

    /**
     * Legacy queue processor - deprecated in favor of direct dedicated broadcasts
     */
    async processScheduledPosts() {
        // Clear any old scheduled posts from memory state to prevent stale publishing
        const remaining = this.state.posts.filter(p => p.status !== 'scheduled');
        if (remaining.length !== this.state.posts.length) {
            this.state.posts = remaining;
            this._saveState();
        }
        return { action: 'idle', dueCount: 0, message: 'Queue is deprecated. Dedicated daily broadcasts handle all publishing.' };
    }

    /**
     * Publishes a single post immediately
     */
    async publishPostNow(postId, force = false) {
        if (!force && this.isSystemPaused()) {
            return { postId, status: 'paused', reason: 'system_paused' };
        }
        const post = this.state.posts.find(p => p.id === postId);
        if (!post) {
            throw new Error(`Post with ID ${postId} not found`);
        }

        const adapter = this.adapters[post.platform];
        if (!adapter) {
            throw new Error(`No adapter found for platform ${post.platform}`);
        }

        post.status = 'publishing';
        this._saveState();

        try {
            logger.info(`[GROWTH ORCHESTRATOR] Dispatching ${post.id} to ${post.platform} adapter...`);
            const publishResult = await adapter.publish({
                title: post.title,
                caption: post.caption,
                target: post.target || (post.platform === 'linkedin' ? 'personal' : undefined),
                firstComment: post.firstComment,
                utmLink: post.utmLink,
                mediaPaths: post.mediaPaths || [],
                pdfPath: post.pdfPath,
                pngUrls: post.pngUrls || [],
                videoUrl: post.videoUrl,
                videoPath: post.videoPath,
                format: post.format
            });

            if (publishResult.success) {
                post.status = 'published';
                post.publishedAt = new Date().toISOString();
                post.platformPostId = publishResult.postId;
                post.platformPostUrl = publishResult.url;
                post.error = null;
                logger.info(`🎉 [GROWTH ORCHESTRATOR] ${post.platform} post live at: ${publishResult.url}`);
            } else {
                post.retries += 1;
                post.status = post.retries >= 3 ? 'failed' : 'scheduled';
                post.error = publishResult.error;
                logger.error(`❌ [GROWTH ORCHESTRATOR] Publish failed for ${post.id}:`, publishResult.error);
            }
        } catch (e) {
            post.retries += 1;
            post.status = post.retries >= 3 ? 'failed' : 'scheduled';
            post.error = e.message;
            logger.error(`❌ [GROWTH ORCHESTRATOR] Unexpected publish exception:`, e);
        }

        this._saveState();
        return { postId: post.id, status: post.status, url: post.platformPostUrl, error: post.error };
    }

    /**
     * Dedicated Daily Facebook Reel Publisher
     * Triggered by cron-job.org or internal scheduler at a fixed daily time.
     * Generates a fresh Reel, renders 8Mbps CBR video with Edge TTS voiceover,
     * and publishes directly to Facebook Reels.
     */
    /**
     * Checks if today's broadcast for the given platform is already locked or completed in Supabase.
     * Guarantees distributed idempotency across multiple containers, server restarts, and dual schedulers.
     * @param {string} platform - 'facebook' | 'linkedin' | 'instagram' | 'threads'
     * @param {string} todayIST - YYYY-MM-DD
     */
    async checkDurableLedger(platform, todayIST) {
        try {
            const ledgerKey = `growth_ledger:${platform}:${todayIST}`;
            const lockKey = `growth_lock:${platform}:${todayIST}`;

            // 1. Check if already successfully published today in durable ledger
            const { data: ledgerEntries } = await supabaseAdmin
                .from('usage_tracking')
                .select('id, created_at')
                .eq('action_type', ledgerKey)
                .limit(1);

            if (ledgerEntries && ledgerEntries.length > 0) {
                logger.info(`[GROWTH ORCHESTRATOR] Platform ${platform} already published today in durable ledger (${todayIST}). Skipping duplicate.`);
                return { isBlocked: true, reason: 'already_published_today' };
            }

            // 2. Also check legacy action_type format (e.g. growth_facebook) for todayIST
            const legacyType = `growth_${platform === 'linkedin' ? 'linkedin_personal' : platform}`;
            const { data: legacyEntries } = await supabaseAdmin
                .from('usage_tracking')
                .select('created_at')
                .eq('action_type', legacyType)
                .order('created_at', { ascending: false })
                .limit(1);

            if (legacyEntries && legacyEntries.length > 0) {
                const lastIST = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(legacyEntries[0].created_at));
                if (lastIST === todayIST) {
                    logger.info(`[GROWTH ORCHESTRATOR] Platform ${platform} already recorded today in legacy tracking (${todayIST}). Skipping duplicate.`);
                    return { isBlocked: true, reason: 'already_published_today' };
                }
            }

            // 3. Check if another concurrent process has an active distributed lock (< 15 min old)
            const { data: activeLocks } = await supabaseAdmin
                .from('usage_tracking')
                .select('id, created_at')
                .eq('action_type', lockKey)
                .order('created_at', { ascending: false })
                .limit(1);

            if (activeLocks && activeLocks.length > 0) {
                const lockAgeMs = Date.now() - new Date(activeLocks[0].created_at).getTime();
                if (lockAgeMs < 15 * 60 * 1000) {
                    logger.warn(`[GROWTH ORCHESTRATOR] Active distributed lock found for ${platform} (${Math.round(lockAgeMs / 1000)}s old). Another worker is publishing. Skipping.`);
                    return { isBlocked: true, reason: 'publish_in_progress' };
                }
            }

            return { isBlocked: false };
        } catch (err) {
            logger.warn(`[GROWTH ORCHESTRATOR] Durable ledger check warning for ${platform}:`, err.message);
            return { isBlocked: false };
        }
    }

    /**
     * Acquires a 15-minute distributed lease lock in Supabase before heavy processing
     */
    async acquireDurableLock(platform, todayIST) {
        try {
            const lockKey = `growth_lock:${platform}:${todayIST}`;
            const { data: users } = await supabaseAdmin.from('users').select('id').limit(1);
            if (users && users.length > 0) {
                const nowIso = new Date().toISOString();
                await supabaseAdmin.from('usage_tracking').insert({
                    user_id: users[0].id,
                    action_type: lockKey,
                    count: 1,
                    period_start: nowIso,
                    period_end: nowIso,
                    created_at: nowIso
                });
                logger.info(`🔒 [GROWTH ORCHESTRATOR] Acquired durable distributed lock: ${lockKey}`);
            }
        } catch (err) {
            logger.warn(`[GROWTH ORCHESTRATOR] Failed to acquire durable lock for ${platform}:`, err.message);
        }
    }

    /**
     * Releases the distributed lease lock (e.g. on failure so retries are never permanently blocked)
     */
    async releaseDurableLock(platform, todayIST) {
        try {
            const lockKey = `growth_lock:${platform}:${todayIST}`;
            await supabaseAdmin
                .from('usage_tracking')
                .delete()
                .eq('action_type', lockKey);
            logger.info(`🔓 [GROWTH ORCHESTRATOR] Released durable distributed lock: ${lockKey}`);
        } catch (err) {
            logger.warn(`[GROWTH ORCHESTRATOR] Failed to release durable lock for ${platform}:`, err.message);
        }
    }

    /**
     * Transition slot status fenced by worker lease ownership
     */
    async _transitionSlot(slotClaim, targetStatus, metadata = {}) {
        if (!slotClaim?.slotKey) return false;
        return publicationSlotService.transitionStatus(
            slotClaim.slotKey,
            targetStatus,
            { ...metadata, workerId: slotClaim.workerId },
            slotClaim.workerId
        );
    }

    /**
     * Commits successful publication to the durable ledger in Supabase
     */
    async commitDurableLedger(platform, todayIST, postId, postUrl) {
        try {
            const ledgerKey = `growth_ledger:${platform}:${todayIST}`;
            const legacyType = `growth_${platform === 'linkedin' ? 'linkedin_personal' : platform}`;
            const { data: users } = await supabaseAdmin.from('users').select('id').limit(1);
            if (users && users.length > 0) {
                const nowIso = new Date().toISOString();
                await supabaseAdmin.from('usage_tracking').insert([
                    {
                        user_id: users[0].id,
                        action_type: ledgerKey,
                        count: 1,
                        period_start: nowIso,
                        period_end: nowIso,
                        created_at: nowIso
                    },
                    {
                        user_id: users[0].id,
                        action_type: legacyType,
                        count: 1,
                        period_start: nowIso,
                        period_end: nowIso,
                        created_at: nowIso
                    }
                ]);
                logger.info(`📝 [GROWTH ORCHESTRATOR] Committed durable ledger record: ${ledgerKey} -> Post: ${postId}`);
            }
            await this.releaseDurableLock(platform, todayIST);
        } catch (err) {
            logger.warn(`[GROWTH ORCHESTRATOR] Failed to commit durable ledger for ${platform}:`, err.message);
        }
    }

    /**
     * Determines the next theme in sequence to guarantee zero consecutive duplicate posts
     */
    getNextRotationalTheme(platform, target = null) {
        const schedule = contentGeneratorService.getDailySchedule();
        logger.info(`🔄 [GROWTH ORCHESTRATOR] Calendar schedule for ${platform} (${target || 'default'}): Day #${schedule.dayNumber} -> Theme "${schedule.theme.name}" (${schedule.theme.id})`);
        return schedule.theme;
    }

    /**
     * Dedicated Daily Facebook Publisher.
     * Alternates formats daily: Carousel vs Reel.
     * Prevents duplicate posts across server restarts by verifying directly against Meta Graph API.
     * Generates 100% fresh, AI-powered non-repeating daily content.
     */
    async publishDailyFacebookReel(force = false, specificThemeId = null, specificFormat = null) {
        if (!force && this.isSystemPaused()) {
            logger.warn('[GROWTH ORCHESTRATOR] Growth publishing is paused. Skipping Facebook.');
            return { action: 'skipped', reason: 'system_paused' };
        }
        const now = new Date();
        const todayIST = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
        logger.info(`[GROWTH ORCHESTRATOR] Starting daily Facebook publication flow for ${todayIST}...`);

        // 1. Mutex Concurrency Lock: Prevent simultaneous executions in this process
        if (this._publishingLocks.facebook) {
            logger.warn(`[GROWTH ORCHESTRATOR] Facebook publication already in progress! Rejecting duplicate concurrent trigger.`);
            return { action: 'skipped', reason: 'publish_in_progress' };
        }

        // 2. Debounce Cooldown: If published within the last 15 minutes, skip immediately
        if (!force && this._lastPublishedTimestamps.facebook && (Date.now() - this._lastPublishedTimestamps.facebook < 15 * 60 * 1000)) {
            logger.info(`[GROWTH ORCHESTRATOR] Facebook post published within the last 15 minutes. Skipping duplicate.`);
            return { action: 'skipped', reason: 'recently_published' };
        }

        // 3. Durable Distributed Idempotency Ledger Check (Supabase + Meta Graph API)
        if (!force) {
            const ledgerCheck = await this.checkDurableLedger('facebook', todayIST);
            if (ledgerCheck.isBlocked) {
                return { action: 'skipped', reason: ledgerCheck.reason };
            }

            const alreadyPostedOnFB = await this.adapters.facebook.hasPublishedTodayIST();
            if (alreadyPostedOnFB) {
                logger.info(`[GROWTH ORCHESTRATOR] Facebook Page already has a post today (${todayIST}). Skipping duplicate.`);
                return { action: 'skipped', reason: 'already_published_today' };
            }
        }

        // Acquire persistent slot lease (State: RENDERING)
        const slotClaim = await publicationSlotService.claimSlot({
            platform: 'facebook',
            slotDate: todayIST,
            slotIndex: 1,
            force
        });
        if (!slotClaim.granted && !force) {
            logger.warn(`[GROWTH ORCHESTRATOR] Facebook publication skipped: slot claim not granted (${slotClaim.reason})`);
            return { action: 'skipped', reason: slotClaim.reason };
        }

        // Acquire process lock and durable distributed lock
        this._publishingLocks.facebook = true;
        await this.acquireDurableLock('facebook', todayIST);

        try {
            // 4. Fetch or dynamically generate today's 100% fresh content
            const dailyPackage = await contentGeneratorService.getOrGenerateDailyContent(now);
            const format = specificFormat || 'reel'; // 100% Reels for maximum organic reach and app downloads!
            const campaignId = `camp_${dailyPackage.themeId || 'daily'}_${Date.now()}`;
            const postId = `post_facebook_${Date.now()}`;

            logger.info(`[GROWTH ORCHESTRATOR] Facebook Scheduled: Topic="${dailyPackage.topic}", Format="${format}"`);

            let renderedReel = null;
            let renderedCarousel = null;

            // 5. Render Media: Reel (with strict RAM limits) or Carousel
            if (format === 'reel') {
                try {
                    logger.info(`[GROWTH ORCHESTRATOR] Rendering Low-RAM Reel for Facebook: "${dailyPackage.topic}" (${dailyPackage.modeName || 'Honest Twin'}, Format: ${dailyPackage.formatType || 'split'})...`);
                    const render2DMotionReel = async () => await mediaRendererService.renderReel({
                        campaignId,
                        postId,
                        creative: dailyPackage.facebook?.creative || dailyPackage.instagram?.creative,
                        format_type: dailyPackage.formatType || 'split',
                        mode: dailyPackage.mode || 'dark',
                        modeName: dailyPackage.modeName || 'Honest / Dark Twin',
                        hook: dailyPackage.facebook.title || dailyPackage.hook,
                        tag: dailyPackage.category || 'SELF-AWARENESS',
                        userExcuse: dailyPackage.chatDialogue?.userDilemma || dailyPackage.linkedin?.slides?.[2]?.left?.user,
                        botReply: dailyPackage.chatDialogue?.standardBotReply || dailyPackage.linkedin?.slides?.[2]?.left?.ai,
                        twinReply: dailyPackage.chatDialogue?.twinModeReply || dailyPackage.linkedin?.slides?.[2]?.right?.ai,
                        shift: dailyPackage.chatDialogue?.shift,
                        split_screen: true,
                        competitorName: dailyPackage.theme?.competitorName || dailyPackage.competitorName || 'ChatGPT',
                        competitorBadge: dailyPackage.theme?.competitorBadge || dailyPackage.competitorBadge || 'CHATGPT (OPENAI)',
                        competitorTag: dailyPackage.theme?.competitorTag || dailyPackage.competitorTag || 'THE YES-MAN',
                        competitorPill: dailyPackage.theme?.competitorPill || dailyPackage.competitorPill || 'CHATGPT • FLATTERY TRAP • ZERO MEMORY',
                        competitorHeader: dailyPackage.theme?.competitorHeader || dailyPackage.competitorHeader || 'WHAT CHATGPT SAYS (THE FLATTERY TRAP)',
                        voiceHook: dailyPackage.facebook.voiceScript?.voiceHook,
                        voiceProblem: dailyPackage.facebook.voiceScript?.voiceProblem,
                        voiceSolution: dailyPackage.facebook.voiceScript?.voiceSolution,
                        voiceCta: dailyPackage.facebook.voiceScript?.voiceCta
                    });

                    if (dailyPackage.creativeVersion === 'talking_reels_v1') {
                        try {
                            renderedReel = await talkingReelService.ensureReady(dailyPackage.istDateStr);
                        } catch (talkingErr) {
                            logger.warn(`[GROWTH ORCHESTRATOR] Facebook talking reel render failed (${talkingErr.message}). Automatic failover to 2D motion reel.`);
                            renderedReel = await render2DMotionReel();
                        }
                    } else {
                        renderedReel = await render2DMotionReel();
                    }
                } catch (reelErr) {
                    logger.warn(`[GROWTH ORCHESTRATOR] Facebook Reel render failed (${reelErr.message}). Automatic failover to Carousel.`);
                }
            }

            // Render carousel slides as primary (for carousel format) or guaranteed failover (if reel render fails)
            if (!renderedReel) {
                logger.info(`[GROWTH ORCHESTRATOR] Rendering Carousel slides for Facebook: "${dailyPackage.topic}"...`);
                renderedCarousel = await mediaRendererService.renderCarousel({
                    campaignId,
                    postId,
                    slides: dailyPackage.facebook.slides || dailyPackage.linkedin.slides
                });
            }

            // 6. Publish to Facebook Page as Reel or Carousel with First Comment
            logger.info(`[GROWTH ORCHESTRATOR] Publishing ${renderedReel ? 'Reel' : 'Carousel'} directly to Facebook Page...`);
            await this._transitionSlot(slotClaim, SlotStatus.PUBLISHING);
            let publishResult;
            try {
                publishResult = await this.adapters.facebook.publish({
                    title: dailyPackage.facebook.title,
                    caption: dailyPackage.facebook.caption,
                    firstComment: dailyPackage.facebook.firstComment,
                    videoPath: renderedReel?.videoPath || null,
                    mediaPaths: renderedCarousel?.pngPaths || [],
                    format: renderedReel ? 'reel' : 'carousel'
                });
            } catch (netErr) {
                logger.error(`[GROWTH ORCHESTRATOR] Ambiguous timeout during Facebook publish: ${netErr.message}. Triggering reconciliation...`);
                const rec = await publicationSlotService.reconcileAmbiguousTimeout({
                    platform: 'facebook',
                    slotKey: slotClaim.slotKey,
                    adapter: this.adapters.facebook
                });
                if (rec.status === SlotStatus.PUBLISHED) {
                    publishResult = { success: true, postId: 'reconciled_after_timeout', url: 'https://facebook.com/TwinGenie' };
                } else {
                    throw netErr;
                }
            }

            // 7. Track published timestamp in Supabase & update debounce timer
            if (publishResult.success) {
                this._lastPublishedTimestamps.facebook = Date.now();
                await this._transitionSlot(slotClaim, SlotStatus.PUBLISHED, {
                    postId: publishResult.postId,
                    postUrl: publishResult.url
                });
                await this.commitDurableLedger('facebook', todayIST, publishResult.postId, publishResult.url);
            } else {
                await this._transitionSlot(slotClaim, SlotStatus.FAILED, {
                    errorMessage: publishResult.error?.message || 'Publishing rejected by Facebook'
                });
                await this.releaseDurableLock('facebook', todayIST);
            }

            // 8. Save to state
            const postRecord = {
                id: postId,
                campaignId,
                platform: 'facebook',
                format: renderedReel ? 'reel' : 'carousel',
                title: dailyPackage.facebook.title,
                caption: dailyPackage.facebook.caption,
                videoPath: renderedReel?.videoPath || null,
                mediaPaths: renderedCarousel?.pngPaths || [],
                status: publishResult.success ? 'published' : 'failed',
                scheduledFor: now.toISOString(),
                publishedAt: publishResult.success ? now.toISOString() : null,
                platformPostId: publishResult.postId,
                platformPostUrl: publishResult.url,
                error: publishResult.error || null,
                retries: 0
            };

            this.state.posts.push(postRecord);
            this._saveState();

            return {
                success: publishResult.success,
                postId: postRecord.id,
                platformPostId: publishResult.postId,
                url: publishResult.url,
                format: postRecord.format,
                topic: dailyPackage.topic,
                error: publishResult.error
            };
        } catch (fbError) {
            await this._transitionSlot(slotClaim, SlotStatus.FAILED, {
                errorMessage: fbError.message
            });
            await this.releaseDurableLock('facebook', todayIST);
            throw fbError;
        } finally {
            await publicationSlotService.releaseSlot(slotClaim.slotKey);
            // Release lock unconditionally
            this._publishingLocks.facebook = false;
        }
    }

    /**
     * Render the selected LinkedIn format; historical approved packages retain their format.
     */
    async renderLinkedInContent(dailyPackage, campaignId, postId, approvedPkg = null) {
        const format = dailyPackage.linkedin.format || 'carousel_pdf';
        if (format === 'text') return {format};
        if (format === 'video') {
            if (dailyPackage.creativeVersion==='talking_reels_v1') {
                try {
                    return {...await talkingReelService.ensureReady(dailyPackage.istDateStr),format};
                } catch (talkingErr) {
                    logger.warn(`[GROWTH ORCHESTRATOR] LinkedIn talking reel render failed (${talkingErr.message}). Automatic failover to 2D reel or carousel.`);
                }
            }
            const creative = dailyPackage.facebook?.creative || approvedPkg?.creative;
            if (creative) {
                try {
                    return {...await mediaRendererService.renderReel({campaignId,postId,creative}),format};
                } catch (reelErr) {
                    logger.warn(`[GROWTH ORCHESTRATOR] LinkedIn 2D reel render failed (${reelErr.message}). Falling back to carousel.`);
                }
            }
            return {...await mediaRendererService.renderCarousel({campaignId,postId,slides:dailyPackage.linkedin.slides}),format:'carousel_pdf'};
        }
        if (format !== 'carousel_pdf') throw new Error('Unsupported LinkedIn format');
        if (approvedPkg?.pdfPath && fs.existsSync(approvedPkg.pdfPath)) return {pdfPath:approvedPkg.pdfPath,pngPaths:approvedPkg.pngPaths,format};
        return {...await mediaRendererService.renderCarousel({campaignId,postId,slides:dailyPackage.linkedin.slides}),format};
    }

    async publishDailyLinkedInPersonal(force = false, specificThemeId = null) {
        if (!force && this.isSystemPaused()) {
            logger.warn('[GROWTH ORCHESTRATOR] Growth publishing is paused. Skipping LinkedIn.');
            return { action: 'skipped', reason: 'system_paused' };
        }
        logger.info(`[GROWTH ORCHESTRATOR] Starting daily LinkedIn Personal Profile publishing flow...`);
        const now = new Date();
        const todayIST = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);

        // 1. Mutex Concurrency Lock: Prevent simultaneous executions in this process
        if (this._publishingLocks.linkedin) {
            logger.warn(`[GROWTH ORCHESTRATOR] LinkedIn publication already in progress! Rejecting duplicate concurrent trigger.`);
            return { action: 'skipped', reason: 'publish_in_progress' };
        }

        // 2. Debounce Cooldown: If published within the last 15 minutes, skip immediately
        if (!force && this._lastPublishedTimestamps.linkedin && (Date.now() - this._lastPublishedTimestamps.linkedin < 15 * 60 * 1000)) {
            logger.info(`[GROWTH ORCHESTRATOR] LinkedIn post published within the last 15 minutes. Skipping duplicate.`);
            return { action: 'skipped', reason: 'recently_published' };
        }

        // 3. Durable Distributed Idempotency Ledger Check (Supabase + local state)
        if (!force) {
            if(this.state.posts.some(p=>p.platform==='linkedin' && p.status==='verifying' && p.slotDate===todayIST)) return {action:'skipped',reason:'publish_outcome_unknown'};
            const ledgerCheck = await this.checkDurableLedger('linkedin', todayIST);
            if (ledgerCheck.isBlocked) {
                return { action: 'skipped', reason: ledgerCheck.reason };
            }

            const alreadyPublishedInMemory = this.state.posts.some(p => {
                if (p.platform !== 'linkedin' || p.target !== 'personal' || p.status !== 'published' || !p.publishedAt) return false;
                const postDateIST = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(p.publishedAt));
                return postDateIST === todayIST;
            });
            if (alreadyPublishedInMemory) {
                logger.info(`[GROWTH ORCHESTRATOR] LinkedIn personal post already published today in local state (${todayIST}). Skipping duplicate.`);
                return { action: 'skipped', reason: 'already_published_today' };
            }

            const alreadyPostedOnLI = await this.adapters.linkedin.hasPublishedTodayIST('personal');
            if (alreadyPostedOnLI) {
                logger.info(`[GROWTH ORCHESTRATOR] LinkedIn Personal Profile already has a post today (${todayIST}). Skipping duplicate.`);
                return { action: 'skipped', reason: 'already_published_today' };
            }
        }

        // Acquire persistent slot lease (State: RENDERING)
        const slotClaim = await publicationSlotService.claimSlot({
            platform: 'linkedin',
            slotDate: todayIST,
            slotIndex: 1,
            force
        });
        if (!slotClaim.granted && !force) {
            logger.warn(`[GROWTH ORCHESTRATOR] LinkedIn publication skipped: slot claim not granted (${slotClaim.reason})`);
            return { action: 'skipped', reason: slotClaim.reason };
        }

        // Acquire process lock and durable distributed lock
        this._publishingLocks.linkedin = true;
        await this.acquireDurableLock('linkedin', todayIST);

        try {
            let dailyPackage;
            let rendered;
            let armInfo;
            let campaignId;
            let postId;
            let assignedPillar = 'pillar_1_psychology';

            // Immutable Approved Content Package with Autonomous Self-Healing Fallback:
            // 1. If an approved package exists on disk for today, publish it with zero regeneration.
            // 2. Otherwise prepare a daily story; publishing can still fail if providers or APIs are unavailable.
            let usedApprovedPackage = false;
            if (process.env.LINKEDIN_CONTENT_EXPERIMENT_V2 === 'true') {
                const pkgResult = approvedContentPackageService.getApprovedPackage('linkedin', todayIST);
                if (pkgResult.valid) {
                    const approvedPkg = pkgResult.package;
                    assignedPillar = approvedPkg.pillarId || 'pillar_1_psychology';
                    logger.info(`🛡️ [GROWTH ORCHESTRATOR] Publishing IMMUTABLE APPROVED PACKAGE: ${approvedPkg.packageId} (Pillar: ${assignedPillar}, Arm: ${approvedPkg.arm}). Zero regeneration.`);

                    dailyPackage = {
                        pillarId: assignedPillar,
                        themeId: approvedPkg.themeId,
                        topic: approvedPkg.topic || approvedPkg.themeId,
                        category: approvedPkg.category || 'AI & SELF-AWARENESS',
                        linkedin: {
                            title: approvedPkg.title || approvedPkg.themeId,
                            caption: approvedPkg.caption,
                            slides: approvedPkg.slides,
                            format: approvedPkg.format || 'carousel_pdf',
                            contentVersion: approvedPkg.contentVersion
                        }
                    };
                    armInfo = {
                        arm: approvedPkg.arm,
                        includeCaptionLink: approvedPkg.includeCaptionLink,
                        skipFirstComment: approvedPkg.skipFirstComment,
                        utmLink: approvedPkg.utmLink,
                        firstComment: approvedPkg.firstComment
                    };

                    campaignId = `camp_${approvedPkg.themeId || 'daily'}_${Date.now()}`;
                    postId = `post_linkedin_personal_${Date.now()}`;

                    rendered = await this.renderLinkedInContent(dailyPackage,campaignId,postId,approvedPkg);
                    usedApprovedPackage = true;
                } else {
                    logger.warn(`⚠️ [GROWTH ORCHESTRATOR] No pre-approved package found for ${todayIST} (${pkgResult.reason}). Gracefully falling back to autonomous rotational curriculum for the scheduled slot.`);
                }
            }

            if (!usedApprovedPackage) {
                // Determine calendar day number and schedule
                const schedule = contentGeneratorService.getDailySchedule(now);
                const dayNumber = schedule.dayNumber;

                // 50/30/20 Pillar rotation cycle
                const pillarCycle = [
                    'pillar_1_psychology', 'pillar_1_psychology', 'pillar_2_generic_ai',
                    'pillar_1_psychology', 'pillar_3_product_demo', 'pillar_1_psychology',
                    'pillar_2_generic_ai', 'pillar_3_product_demo', 'pillar_1_psychology',
                    'pillar_2_generic_ai'
                ];
                assignedPillar = pillarCycle[dayNumber % 10];

                // Pair-matched A/B experiment assignment
                armInfo = this.getExperimentAssignment({
                    pillarId: assignedPillar,
                    format: 'carousel_pdf',
                    dayNumber,
                    themeId: specificThemeId || schedule.theme?.id || 'daily'
                });

                logger.info(`🔬 [GROWTH ORCHESTRATOR] LinkedIn A/B Assignment: Arm "${armInfo.arm}" in bucket "${armInfo.bucketKey}" (Caption link: ${armInfo.includeCaptionLink}, Skip comment: ${armInfo.skipFirstComment})`);

                // 4. Fetch or dynamically generate today's content with experiment options
                dailyPackage = await contentGeneratorService.getOrGenerateDailyContent(now, {
                    includeCaptionLink: armInfo.includeCaptionLink,
                    experimentArm: armInfo.arm,
                    pillarId: assignedPillar,
                    utmLink: armInfo.utmLink,
                    specificThemeId
                });
                campaignId = `camp_${dailyPackage.themeId || 'daily'}_${Date.now()}`;
                postId = `post_linkedin_personal_${Date.now()}`;

                logger.info(`[GROWTH ORCHESTRATOR] Today's LinkedIn Topic: "${dailyPackage.topic}" (${dailyPackage.category})`);

                // Render the weekday's native format from the same canonical daily story.
                rendered = await this.renderLinkedInContent(dailyPackage,campaignId,postId);

                // Auto-save generated package so it has durable audit provenance
                try {
                    approvedContentPackageService.saveApprovedPackage({
                        packageId: `pkg_linkedin_${todayIST.replace(/-/g, '')}_auto`,
                        version: dailyPackage.linkedin.contentVersion ? 'v3.0.0' : 'v2.0.0',
                        contentVersion: dailyPackage.linkedin.contentVersion,
                        format: rendered.format,
                        creative: dailyPackage.facebook?.creative,
                        status: 'approved',
                        approvedBy: 'Autonomous Engine',
                        approvedAt: new Date().toISOString(),
                        platform: 'linkedin',
                        date: todayIST,
                        scheduledPublishTimeIST: '08:30:00',
                        pillarId: assignedPillar,
                        themeId: dailyPackage.themeId || 'daily',
                        topic: dailyPackage.topic,
                        category: dailyPackage.category || 'SELF-AWARENESS',
                        arm: armInfo.arm,
                        skipFirstComment: armInfo.skipFirstComment,
                        includeCaptionLink: armInfo.includeCaptionLink,
                        utmLink: armInfo.utmLink,
                        firstComment: armInfo.firstComment || null,
                        caption: dailyPackage.linkedin.caption,
                        slides: dailyPackage.linkedin.slides,
                        pdfPath: rendered.pdfPath,
                        pngPaths: rendered.pngPaths
                    });
                } catch (pkgSaveErr) {
                    logger.warn(`[GROWTH ORCHESTRATOR] Warning auto-saving package record:`, pkgSaveErr.message);
                }
            }

            // 6. Publish to LinkedIn via official API (strictly no self-comments & clean human typography)
            logger.info(`[GROWTH ORCHESTRATOR] Dispatching selected native format to LinkedIn personal profile...`);
            await this._transitionSlot(slotClaim, SlotStatus.PUBLISHING);
            const cleanCaption = cleanLinkedInHumanCaption(dailyPackage.linkedin.caption, {
                includeCaptionLink: armInfo.includeCaptionLink !== false,
                utmLink: armInfo.utmLink
            });
            let publishResult;
            try {
                publishResult = await this.adapters.linkedin.postToPersonalProfile({
                    title: dailyPackage.linkedin.title,
                    caption: cleanCaption,
                    format: rendered.format,
                    videoPath: rendered.videoPath,
                    pdfPath: rendered.pdfPath,
                    pngPaths: rendered.pngPaths,
                    utmLink: armInfo.utmLink,
                    skipFirstComment: true,
                    firstComment: null
                });
            } catch (netErr) {
                if(netErr.code==='LINKEDIN_PUBLISH_AMBIGUOUS') {
                    // A timed-out create may already be live. Do not reset to FAILED or retry blindly.
                    await this._transitionSlot(slotClaim,SlotStatus.VERIFYING,{errorMessage:netErr.message});
                    this.state.posts.push({id:postId,campaignId,platform:'linkedin',target:'personal',slotDate:todayIST,status:'verifying',format:rendered.format,error:netErr.message});
                    this._saveState();
                    return {success:false,needsVerification:true,reason:'publish_outcome_unknown',error:netErr.message};
                }
                logger.error(`[GROWTH ORCHESTRATOR] Ambiguous timeout during LinkedIn publish: ${netErr.message}. Triggering reconciliation...`);
                const rec = await publicationSlotService.reconcileAmbiguousTimeout({
                    platform: 'linkedin',
                    slotKey: slotClaim.slotKey,
                    adapter: this.adapters.linkedin
                });
                if (rec.status === SlotStatus.PUBLISHED) {
                    publishResult = { success: true, postId: 'reconciled_after_timeout', url: 'https://linkedin.com/in/ashwanikumar' };
                } else {
                    throw netErr;
                }
            }

            if (publishResult.simulated) publishResult = {success:false,error:'LinkedIn credentials unavailable; simulated publishing is not a live post'};
            // 7. Commit to Durable Distributed Ledger
            if (publishResult.success) {
                this._lastPublishedTimestamps.linkedin = Date.now();
                await this._transitionSlot(slotClaim, SlotStatus.PUBLISHED, {
                    postId: publishResult.postId,
                    postUrl: publishResult.url
                });
                await this.commitDurableLedger('linkedin', todayIST, publishResult.postId, publishResult.url);
            } else {
                await this._transitionSlot(slotClaim, SlotStatus.FAILED, {
                    errorMessage: publishResult.error?.message || 'Publishing rejected by LinkedIn'
                });
                await this.releaseDurableLock('linkedin', todayIST);
            }

            // 8. Save to local state
            const postRecord = {
                id: postId,
                campaignId,
                platform: 'linkedin',
                target: 'personal',
                format: rendered.format,
                videoPath: rendered.videoPath,
                creativeRevision: rendered.creativeRevision,
                title: dailyPackage.linkedin.title,
                caption: cleanCaption,
                pdfPath: rendered.pdfPath,
                mediaPaths: rendered.pngPaths,
                status: publishResult.success ? 'published' : 'failed',
                scheduledFor: now.toISOString(),
                publishedAt: publishResult.success ? now.toISOString() : null,
                platformPostId: publishResult.postId,
                platformPostUrl: publishResult.url,
                error: publishResult.error || null,
                retries: 0,
                experiment: {
                    name: 'linkedin_link_placement_v2',
                    arm: armInfo.arm,
                    matchedPairBucket: armInfo.bucketKey,
                    sampleStatus: armInfo.sampleStatus,
                    attribution: {
                        channel: 'linkedin',
                        medium: armInfo.includeCaptionLink !== false ? 'post_caption' : 'no_post_link',
                        campaign: dailyPackage.pillarId || assignedPillar,
                        content: dailyPackage.themeId,
                        destination: 'google_play_store',
                        attributionLimitation: 'Play Install Referrer broadcast tracking; iOS organic search installs recorded as unknown_organic.'
                    }
                }
            };

            this.state.posts.push(postRecord);
            this._saveState();

            return {
                success: publishResult.success,
                postId: postRecord.id,
                platformPostId: publishResult.postId,
                url: publishResult.url,
                topic: dailyPackage.topic,
                totalSlides: rendered.totalSlides,
                pdfPath: rendered.pdfPath,
                error: publishResult.error
            };
        } catch (liError) {
            await this._transitionSlot(slotClaim, SlotStatus.FAILED, {
                errorMessage: liError.message
            });
            await this.releaseDurableLock('linkedin', todayIST);
            throw liError;
        } finally {
            await publicationSlotService.releaseSlot(slotClaim.slotKey);
            this._publishingLocks.linkedin = false;
        }
    }

    /**
     * Publishes today's high-converting Carousel or Reel to Instagram account @twingenie.app.
     * Alternates formats daily in strict lockstep with Facebook: (Day N: Carousel, Day N+1: Reel).
     * @param {boolean} force - If true, bypasses the duplicate post throttle
     * @param {string|null} specificFormat - Optional manual override ('carousel' | 'reel')
     */
    async publishDailyInstagram(force = false, specificFormat = null) {
        if (!force && this.isSystemPaused()) {
            logger.warn('[GROWTH ORCHESTRATOR] Growth publishing is paused. Skipping Instagram.');
            return { action: 'skipped', reason: 'system_paused' };
        }
        logger.info(`[GROWTH ORCHESTRATOR] Starting daily Instagram publishing flow...`);
        const now = new Date();
        const todayIST = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);

        // 1. Mutex Concurrency Lock: Prevent simultaneous executions in this process
        if (this._publishingLocks.instagram) {
            logger.warn(`[GROWTH ORCHESTRATOR] Instagram publication already in progress! Rejecting duplicate concurrent trigger.`);
            return { action: 'skipped', reason: 'publish_in_progress' };
        }

        // 2. Debounce Cooldown: If published within the last 15 minutes, skip immediately
        if (!force && this._lastPublishedTimestamps.instagram && (Date.now() - this._lastPublishedTimestamps.instagram < 15 * 60 * 1000)) {
            logger.info(`[GROWTH ORCHESTRATOR] Instagram post published within the last 15 minutes. Skipping duplicate.`);
            return { action: 'recently_published' };
        }

        // 3. Durable Distributed Idempotency Ledger Check (Supabase + Instagram API verification)
        if (!force) {
            const ledgerCheck = await this.checkDurableLedger('instagram', todayIST);
            if (ledgerCheck.isBlocked) {
                return { action: 'skipped', reason: ledgerCheck.reason };
            }

            const alreadyPostedOnIG = await this.adapters.instagram.hasPublishedTodayIST();
            if (alreadyPostedOnIG) {
                logger.info(`[GROWTH ORCHESTRATOR] Instagram account @twingenie.app already has a post today (${todayIST}). Skipping duplicate.`);
                return { action: 'skipped', reason: 'already_published_today' };
            }
        }

        // Acquire persistent slot lease (State: RENDERING)
        const slotClaim = await publicationSlotService.claimSlot({
            platform: 'instagram',
            slotDate: todayIST,
            slotIndex: 1,
            force
        });
        if (!slotClaim.granted && !force) {
            logger.warn(`[GROWTH ORCHESTRATOR] Instagram publication skipped: slot claim not granted (${slotClaim.reason})`);
            return { action: 'skipped', reason: slotClaim.reason };
        }

        // Acquire process lock and durable distributed lock
        this._publishingLocks.instagram = true;
        await this.acquireDurableLock('instagram', todayIST);

        try {
            // 4. Fetch or dynamically generate today's 100% fresh content
            const dailyPackage = await contentGeneratorService.getOrGenerateDailyContent(now);
            // Locked to 100% REELS for maximum algorithmic distribution & installs
            const format = specificFormat || 'reel';
            const campaignId = `camp_ig_${dailyPackage.themeId || 'daily'}_${Date.now()}`;
            const postId = `post_instagram_${Date.now()}`;

            logger.info(`[GROWTH ORCHESTRATOR] Instagram Scheduled: Topic="${dailyPackage.topic}", Format="${format}"`);

            const igCaption = dailyPackage.instagram?.caption
                || dailyPackage.facebook?.caption
                || `${dailyPackage.hook || dailyPackage.topic} 🪞\n\n${dailyPackage.linkedin?.caption || ''}\n\n📲 Meet TwinGenie — an honest AI companion alternative to ChatGPT and Replika. Free on Google Play & twingenie.app.\n\n#TwinGenie #Replika #ChatGPT #AICompanion #SelfImprovement`;

            let renderedReel = null;
            let renderedCarousel = null;

            // 5. Render Media: Reel (with strict RAM limits) or Carousel
            if (format === 'reel') {
                try {
                    logger.info(`[GROWTH ORCHESTRATOR] Rendering Low-RAM Reel for Instagram @twingenie.app: "${dailyPackage.topic}" (${dailyPackage.modeName || 'Honest Twin'}, Format: ${dailyPackage.formatType || 'split'})...`);
                    const render2DMotionReel = async () => await mediaRendererService.renderReel({
                        campaignId,
                        postId,
                        creative: dailyPackage.facebook?.creative || dailyPackage.instagram?.creative,
                        format_type: dailyPackage.formatType || 'split',
                        mode: dailyPackage.mode || 'dark',
                        modeName: dailyPackage.modeName || 'Honest / Dark Twin',
                        hook: dailyPackage.facebook.title || dailyPackage.hook,
                        tag: dailyPackage.category || 'SELF-AWARENESS',
                        userExcuse: dailyPackage.chatDialogue?.userDilemma || dailyPackage.linkedin?.slides?.[2]?.left?.user,
                        botReply: dailyPackage.chatDialogue?.standardBotReply || dailyPackage.linkedin?.slides?.[2]?.left?.ai,
                        twinReply: dailyPackage.chatDialogue?.twinModeReply || dailyPackage.linkedin?.slides?.[2]?.right?.ai,
                        shift: dailyPackage.chatDialogue?.shift,
                        split_screen: true,
                        competitorName: dailyPackage.theme?.competitorName || dailyPackage.competitorName || 'ChatGPT',
                        competitorBadge: dailyPackage.theme?.competitorBadge || dailyPackage.competitorBadge || 'CHATGPT (OPENAI)',
                        competitorTag: dailyPackage.theme?.competitorTag || dailyPackage.competitorTag || 'THE YES-MAN',
                        competitorPill: dailyPackage.theme?.competitorPill || dailyPackage.competitorPill || 'CHATGPT • FLATTERY TRAP • ZERO MEMORY',
                        competitorHeader: dailyPackage.theme?.competitorHeader || dailyPackage.competitorHeader || 'WHAT CHATGPT SAYS (THE FLATTERY TRAP)',
                        voiceHook: dailyPackage.facebook.voiceScript?.voiceHook,
                        voiceProblem: dailyPackage.facebook.voiceScript?.voiceProblem,
                        voiceSolution: dailyPackage.facebook.voiceScript?.voiceSolution,
                        voiceCta: dailyPackage.facebook.voiceScript?.voiceCta
                    });

                    if (dailyPackage.creativeVersion === 'talking_reels_v1') {
                        try {
                            renderedReel = await talkingReelService.ensureReady(dailyPackage.istDateStr);
                        } catch (talkingErr) {
                            logger.warn(`[GROWTH ORCHESTRATOR] Instagram talking reel render failed (${talkingErr.message}). Automatic failover to 2D motion reel.`);
                            renderedReel = await render2DMotionReel();
                        }
                    } else {
                        renderedReel = await render2DMotionReel();
                    }
                } catch (reelErr) {
                    logger.warn(`[GROWTH ORCHESTRATOR] Instagram Reel render failed (${reelErr.message}). Automatic failover to Carousel.`);
                }
            }

            // Render carousel slides as primary (for carousel format) or guaranteed failover (if reel render fails)
            if (!renderedReel) {
                logger.info(`[GROWTH ORCHESTRATOR] Rendering Carousel slides for Instagram @twingenie.app: "${dailyPackage.topic}"...`);
                renderedCarousel = await mediaRendererService.renderCarousel({
                    campaignId,
                    postId,
                    slides: dailyPackage.facebook.slides || dailyPackage.linkedin.slides
                });
            }

            // 6. Dispatch to Instagram via official API
            logger.info(`[GROWTH ORCHESTRATOR] Dispatching ${renderedReel ? 'Reel' : 'Carousel'} to Instagram account @twingenie.app...`);
            await this._transitionSlot(slotClaim, SlotStatus.PUBLISHING);
            let publishResult;
            try {
                publishResult = await this.adapters.instagram.publish({
                    caption: igCaption,
                    videoUrl: renderedReel?.videoUrl || null,
                    pngUrls: renderedCarousel?.pngUrls || [],
                    format: renderedReel ? 'reel' : 'carousel'
                });
            } catch (netErr) {
                logger.error(`[GROWTH ORCHESTRATOR] Ambiguous timeout during Instagram publish: ${netErr.message}. Triggering reconciliation...`);
                const rec = await publicationSlotService.reconcileAmbiguousTimeout({
                    platform: 'instagram',
                    slotKey: slotClaim.slotKey,
                    adapter: this.adapters.instagram
                });
                if (rec.status === SlotStatus.PUBLISHED) {
                    publishResult = { success: true, postId: 'reconciled_after_timeout', url: 'https://instagram.com/twingenie.app' };
                } else {
                    throw netErr;
                }
            }

            // 7. Commit to Durable Distributed Ledger
            if (publishResult.success) {
                this._lastPublishedTimestamps.instagram = Date.now();
                await this._transitionSlot(slotClaim, SlotStatus.PUBLISHED, {
                    postId: publishResult.postId,
                    postUrl: publishResult.url
                });
                await this.commitDurableLedger('instagram', todayIST, publishResult.postId, publishResult.url);
            } else {
                await this._transitionSlot(slotClaim, SlotStatus.FAILED, {
                    errorMessage: publishResult.error?.message || 'Publishing rejected by Instagram'
                });
                await this.releaseDurableLock('instagram', todayIST);
            }

            // 8. Save to local state
            const postRecord = {
                id: postId,
                campaignId,
                platform: 'instagram',
                format: renderedReel ? 'reel' : 'carousel',
                title: dailyPackage.topic,
                caption: igCaption,
                videoUrl: renderedReel?.videoUrl || null,
                mediaUrls: renderedCarousel?.pngUrls || [],
                status: publishResult.success ? 'published' : 'failed',
                scheduledFor: now.toISOString(),
                publishedAt: publishResult.success ? now.toISOString() : null,
                platformPostId: publishResult.postId,
                platformPostUrl: publishResult.url,
                error: publishResult.error || null
            };

            this.state.posts.push(postRecord);
            this._saveState();

            return {
                success: publishResult.success,
                postId: postRecord.id,
                platformPostId: publishResult.postId,
                url: publishResult.url,
                format: postRecord.format,
                topic: dailyPackage.topic,
                error: publishResult.error
            };
        } catch (igError) {
            await this._transitionSlot(slotClaim, SlotStatus.FAILED, {
                errorMessage: igError.message
            });
            await this.releaseDurableLock('instagram', todayIST);
            throw igError;
        } finally {
            await publicationSlotService.releaseSlot(slotClaim.slotKey);
            this._publishingLocks.instagram = false;
        }
    }

    /**
     * Publishes today's high-engagement micro-reflection to Threads account @twingenie.app.
     * Enforces strict 500-character limits and natural conversational engagement.
     * @param {boolean} force - If true, bypasses the duplicate post throttle
     */
    async publishDailyThreads(force = false) {
        if (!force && this.isSystemPaused()) {
            logger.warn('[GROWTH ORCHESTRATOR] Growth publishing is paused. Skipping Threads.');
            return { action: 'skipped', reason: 'system_paused' };
        }
        logger.info(`[GROWTH ORCHESTRATOR] Starting daily Threads publishing flow...`);
        const now = new Date();
        const todayIST = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);

        // 1. Mutex Concurrency Lock: Prevent simultaneous executions in this process
        if (this._publishingLocks.threads) {
            logger.warn(`[GROWTH ORCHESTRATOR] Threads publication already in progress! Rejecting duplicate concurrent trigger.`);
            return { action: 'skipped', reason: 'publish_in_progress' };
        }

        // 2. Debounce Cooldown: If published within the last 15 minutes, skip immediately
        if (!force && this._lastPublishedTimestamps.threads && (Date.now() - this._lastPublishedTimestamps.threads < 15 * 60 * 1000)) {
            logger.info(`[GROWTH ORCHESTRATOR] Threads post published within the last 15 minutes. Skipping duplicate.`);
            return { action: 'recently_published' };
        }

        // 3. Durable Distributed Idempotency Ledger Check (Supabase + Threads API verification)
        if (!force) {
            const ledgerCheck = await this.checkDurableLedger('threads', todayIST);
            if (ledgerCheck.isBlocked) {
                return { action: 'skipped', reason: ledgerCheck.reason };
            }

            const alreadyPostedOnThreads = await this.adapters.threads.hasPublishedTodayIST();
            if (alreadyPostedOnThreads) {
                logger.info(`[GROWTH ORCHESTRATOR] Threads account @twingenie.app already has a post today (${todayIST}). Skipping duplicate.`);
                return { action: 'skipped', reason: 'already_published_today' };
            }
        }

        // Acquire persistent slot lease (State: RENDERING)
        const slotClaim = await publicationSlotService.claimSlot({
            platform: 'threads',
            slotDate: todayIST,
            slotIndex: 1,
            force
        });
        if (!slotClaim.granted && !force) {
            logger.warn(`[GROWTH ORCHESTRATOR] Threads publication skipped: slot claim not granted (${slotClaim.reason})`);
            return { action: 'skipped', reason: slotClaim.reason };
        }

        // Acquire process lock and durable distributed lock
        this._publishingLocks.threads = true;
        await this.acquireDurableLock('threads', todayIST);

        try {
            // 4. Fetch or dynamically generate today's content
            const dailyPackage = await contentGeneratorService.getOrGenerateDailyContent(now);
            const campaignId = `camp_th_${dailyPackage.themeId || 'daily'}_${Date.now()}`;
            const postId = `post_threads_${Date.now()}`;

            // Threads 500-character micro-essay format
            const hook = dailyPackage.hook || dailyPackage.facebook?.title || dailyPackage.topic;
            const insight = dailyPackage.facebook?.caption ? dailyPackage.facebook.caption.split('\n')[0] : 'Most AI tools flatter you. TwinGenie acts as a true cognitive mirror.';
            const playStoreLink = 'https://play.google.com/store/apps/details?id=com.asmind.app';

            let threadText = dailyPackage.threads?.text || `${hook} 🪞\n\n${insight}\n\nMeet your AI digital twin free on Google Play:\n📲 ${playStoreLink}`;
            if (threadText.length > 500) {
                threadText = threadText.slice(0, 496) + '...';
            }

            logger.info(`[GROWTH ORCHESTRATOR] Dispatching micro-reflection to Threads account @twingenie.app...`);
            await this._transitionSlot(slotClaim, SlotStatus.PUBLISHING);
            let publishResult;
            try {
                publishResult = await this.adapters.threads.publish({
                    text: threadText
                });
            } catch (netErr) {
                logger.error(`[GROWTH ORCHESTRATOR] Ambiguous timeout during Threads publish: ${netErr.message}. Triggering reconciliation...`);
                const rec = await publicationSlotService.reconcileAmbiguousTimeout({
                    platform: 'threads',
                    slotKey: slotClaim.slotKey,
                    adapter: this.adapters.threads
                });
                if (rec.status === SlotStatus.PUBLISHED) {
                    publishResult = { success: true, postId: 'reconciled_after_timeout', url: 'https://threads.net/@twingenie.app' };
                } else {
                    throw netErr;
                }
            }

            // 5. Commit to Durable Distributed Ledger
            if (publishResult.success) {
                this._lastPublishedTimestamps.threads = Date.now();
                await this._transitionSlot(slotClaim, SlotStatus.PUBLISHED, {
                    postId: publishResult.postId,
                    postUrl: publishResult.url
                });
                await this.commitDurableLedger('threads', todayIST, publishResult.postId, publishResult.url);
            } else {
                await this._transitionSlot(slotClaim, SlotStatus.FAILED, {
                    errorMessage: publishResult.error?.message || 'Publishing rejected by Threads'
                });
                await this.releaseDurableLock('threads', todayIST);
            }

            // 6. Save to local state
            const postRecord = {
                id: postId,
                campaignId,
                platform: 'threads',
                format: 'text',
                title: dailyPackage.topic,
                caption: threadText,
                status: publishResult.success ? 'published' : 'failed',
                scheduledFor: now.toISOString(),
                publishedAt: publishResult.success ? now.toISOString() : null,
                platformPostId: publishResult.postId,
                platformPostUrl: publishResult.url,
                error: publishResult.error || null
            };

            this.state.posts.push(postRecord);
            this._saveState();

            return {
                success: publishResult.success,
                postId: postRecord.id,
                platformPostId: publishResult.postId,
                url: publishResult.url,
                topic: dailyPackage.topic,
                error: publishResult.error
            };
        } catch (thError) {
            await this._transitionSlot(slotClaim, SlotStatus.FAILED, {
                errorMessage: thError.message
            });
            await this.releaseDurableLock('threads', todayIST);
            throw thError;
        } finally {
            await publicationSlotService.releaseSlot(slotClaim.slotKey);
            this._publishingLocks.threads = false;
        }
    }

    /**
     * Publishes today's daily YouTube Short when YouTube OAuth credentials are configured.
     */
    async publishDailyYouTube(force = false, targetDateStr = null) {
        if (!force && this.isSystemPaused()) {
            logger.warn('[GROWTH ORCHESTRATOR] Growth publishing is paused. Skipping YouTube.');
            return { action: 'skipped', reason: 'system_paused' };
        }

        if (!this.adapters.youtube.isConfigured()) {
            return { action: 'skipped', reason: 'youtube_credentials_not_configured' };
        }

        const now = targetDateStr ? new Date(`${targetDateStr}T12:00:00Z`) : new Date();
        const todayIST = targetDateStr || new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);

        if (this._publishingLocks.youtube) {
            return { action: 'skipped', reason: 'publish_in_progress' };
        }

        if (!force && this._lastPublishedTimestamps.youtube && Date.now() - this._lastPublishedTimestamps.youtube < 15 * 60 * 1000) {
            return { action: 'skipped', reason: 'recently_published' };
        }

        if (!force) {
            const ledgerCheck = await this.checkDurableLedger('youtube', todayIST);
            if (ledgerCheck.isBlocked) {
                return { action: 'skipped', reason: ledgerCheck.reason };
            }
        }

        const slotClaim = await publicationSlotService.claimSlot({
            platform: 'youtube',
            slotDate: todayIST,
            slotIndex: 1,
            force,
        });
        if (!slotClaim.granted && !force) {
            return { action: 'skipped', reason: slotClaim.reason };
        }

        this._publishingLocks.youtube = true;
        await this.acquireDurableLock('youtube', todayIST);

        try {
            const dailyPackage = await contentGeneratorService.getOrGenerateDailyContent(now);
            const reelPkg = dailyPackage.facebook || dailyPackage.instagram || {};
            let renderResult = null;
            if (dailyPackage.creativeVersion === 'talking_reels_v1') {
                renderResult = await talkingReelService.ensureReady(dailyPackage.istDateStr);
            } else {
                const motionPkg = buildSocialPilotPackage(now);
                renderResult = await mediaRendererService.renderReel({
                    campaignId: `yt_${todayIST}`,
                    postId: Date.now(),
                    creative: motionPkg.youtube?.creative || motionPkg.facebook?.creative,
                    mode: motionPkg.mode || 'dark',
                    hook: motionPkg.hook || motionPkg.topic,
                    tag: 'TWINGENIE',
                    caption: motionPkg.facebook?.caption || motionPkg.topic,
                });
            }

            const isTalking = renderResult?.renderVersion === 'talking_reels_v1';
            const publishResult = await this.adapters.youtube.publish({
                title: ((isTalking ? dailyPackage.youtube?.title : null) || dailyPackage.hook || dailyPackage.topic || 'When your friend stops sugarcoating it').slice(0, 95),
                description: dailyPackage.youtube?.description || dailyPackage.youtube?.caption || `${reelPkg.caption || dailyPackage.topic}\n\nhttps://twingenie.app/download?utm_source=youtube&utm_medium=shorts`,
                pinnedComment: dailyPackage.youtube?.pinnedComment || null,
                tags: dailyPackage.youtube?.tags || undefined,
                defaultLanguage: dailyPackage.youtube?.defaultLanguage || 'en',
                defaultAudioLanguage: dailyPackage.youtube?.defaultAudioLanguage || 'en-US',
                categoryId: dailyPackage.youtube?.categoryId || '22',
                videoPath: renderResult?.videoPath || renderResult?.localPath,
            });

            if (publishResult.success && !publishResult.simulated) {
                this._lastPublishedTimestamps.youtube = Date.now();
                await this._transitionSlot(slotClaim, SlotStatus.PUBLISHED, {
                    postId: publishResult.postId,
                    postUrl: publishResult.url,
                });
                await this.commitDurableLedger('youtube', todayIST, publishResult);
            } else {
                await this._transitionSlot(slotClaim, SlotStatus.FAILED, {
                    errorMessage: publishResult.error || 'YouTube upload failed',
                });
            }

            return publishResult;
        } catch (ytErr) {
            await this._transitionSlot(slotClaim, SlotStatus.FAILED, {
                errorMessage: ytErr.message,
            });
            await this.releaseDurableLock('youtube', todayIST);
            throw ytErr;
        } finally {
            await publicationSlotService.releaseSlot(slotClaim.slotKey);
            this._publishingLocks.youtube = false;
        }
    }

    /**
     * Unified Daily Broadcast: Dispatches Facebook Reel, LinkedIn Carousel, Instagram Carousel, Threads & YouTube.
     * @param {boolean} force - Force publish even if already published today
     */
    async publishDailyBroadcast(force = false) {
        if (!force && this.isSystemPaused()) {
            return { action: 'skipped', reason: 'system_paused' };
        }
        logger.info(`🚀 [GROWTH ORCHESTRATOR] Initiating Unified Daily Broadcast (Facebook + LinkedIn + Instagram + Threads + YouTube, force=${force})...`);
        const results = {
            timestamp: new Date().toISOString(),
            facebook: null,
            linkedin: null,
            instagram: null,
            threads: null,
            youtube: null
        };

        try {
            results.facebook = await this.publishDailyFacebookReel(force);
        } catch (fbErr) {
            logger.error('[GROWTH ORCHESTRATOR] Daily Facebook publish failed:', fbErr);
            results.facebook = { success: false, error: fbErr.message };
        }

        try {
            results.linkedin = await this.publishDailyLinkedInPersonal(force);
        } catch (liErr) {
            logger.error('[GROWTH ORCHESTRATOR] Daily LinkedIn publish failed:', liErr);
            results.linkedin = { success: false, error: liErr.message };
        }

        try {
            results.instagram = await this.publishDailyInstagram(force);
        } catch (igErr) {
            logger.error('[GROWTH ORCHESTRATOR] Daily Instagram publish failed:', igErr);
            results.instagram = { success: false, error: igErr.message };
        }

        try {
            results.threads = await this.publishDailyThreads(force);
        } catch (thErr) {
            logger.error('[GROWTH ORCHESTRATOR] Daily Threads publish failed:', thErr);
            results.threads = { success: false, error: thErr.message };
        }

        try {
            results.youtube = await this.publishDailyYouTube(force);
        } catch (ytErr) {
            logger.error('[GROWTH ORCHESTRATOR] Daily YouTube publish failed:', ytErr);
            results.youtube = { success: false, error: ytErr.message };
        }

        logger.info(`✅ [GROWTH ORCHESTRATOR] Unified Daily Broadcast finished: FB=${results.facebook?.success || results.facebook?.action}, LI=${results.linkedin?.success || results.linkedin?.action}, IG=${results.instagram?.success || results.instagram?.action}, Threads=${results.threads?.success || results.threads?.action}, YouTube=${results.youtube?.success || results.youtube?.action}`);
        return results;
    }
}

const growthOrchestratorService = new GrowthOrchestratorService();
export default growthOrchestratorService;
