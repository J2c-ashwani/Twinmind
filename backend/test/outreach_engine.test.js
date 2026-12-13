import { describe, it } from 'node:test';
import assert from 'node:assert';
import leadDiscoveryService, { PERMANENT_SUPPRESSION_LIST } from '../src/services/leadDiscoveryService.js';
import { buildBuyerOutreachDraft } from '../src/services/acquisitionResearchService.js';
import prOutreachService from '../src/services/prOutreachService.js';
import investorOutreachService from '../src/services/investorOutreachService.js';
import acquisitionCampaignService from '../src/services/acquisitionCampaignService.js';
import supabaseAdmin from '../src/config/supabase.js';

describe('Autonomous Continuous Outreach Engine & Auto-Replenishment', () => {

    describe('Lead Discovery & Suppression Defenses', () => {
        it('should maintain verified candidate catalogs across all three campaign pillars', () => {
            const prCatalog = leadDiscoveryService.getCatalog('pr');
            const invCatalog = leadDiscoveryService.getCatalog('investor');
            const acqCatalog = leadDiscoveryService.getCatalog('acquisition');

            assert.ok(prCatalog.length >= 20, `PR catalog should have >= 20 leads (found ${prCatalog.length})`);
            assert.ok(invCatalog.length >= 20, `Investor catalog should have >= 20 leads (found ${invCatalog.length})`);
            assert.ok(acqCatalog.length >= 20, `Acquisition catalog should have >= 20 leads (found ${acqCatalog.length})`);
        });

        it('should strictly reject invalid email syntax and suppressed contacts', () => {
            assert.strictEqual(leadDiscoveryService.isValidEmail('invalid-email'), false);
            assert.strictEqual(leadDiscoveryService.isValidEmail('missing@tld'), false);
            assert.strictEqual(leadDiscoveryService.isValidEmail(''), false);

            // Reconciled suppression list
            for (const suppressed of PERMANENT_SUPPRESSION_LIST) {
                assert.strictEqual(leadDiscoveryService.isValidEmail(suppressed), false, `Suppressed email ${suppressed} must be blocked`);
            }

            // Valid corporate email
            assert.strictEqual(leadDiscoveryService.isValidEmail('amanda@techcrunch.com'), true);
            assert.strictEqual(leadDiscoveryService.isValidEmail('omoore@a16z.com'), true);
            assert.strictEqual(leadDiscoveryService.isValidEmail('roy@bloombergbeta.com'), true);
            assert.strictEqual(leadDiscoveryService.isValidEmail('hi@tiny.com'), true);
            assert.strictEqual(leadDiscoveryService.isValidEmail('pete@theneurondaily.com'), true);

            // Bounced & dead addresses must be blocked
            assert.strictEqual(leadDiscoveryService.isValidEmail('rbahat@bloombergbeta.com'), false);
            assert.strictEqual(leadDiscoveryService.isValidEmail('manda@tiny.com'), false);
            assert.strictEqual(leadDiscoveryService.isValidEmail('acquisitions@thehappyharbor.com'), false);
            assert.strictEqual(leadDiscoveryService.isValidEmail('acquisitions@appspree.co'), false);
            assert.strictEqual(leadDiscoveryService.isValidEmail('acquisitions@nalasoft.com'), false);
        });

        it('should synthesize tailored pitches with truthful positioning and opt-out compliance', () => {
            const prPitch = leadDiscoveryService.generatePitch('pr', {
                recipientName: 'Amanda Silberling',
                organization: 'TechCrunch',
                angle: 'reddit_backlash'
            });
            assert.ok(prPitch.subject.includes('anti-sycophancy'));
            assert.ok(prPitch.bodyText.includes('TwinGenie'));
            assert.ok(!prPitch.bodyText.includes('Clinical Therapist'));

            const invPitch = leadDiscoveryService.generatePitch('investor', {
                recipientName: 'Olivia Moore',
                organization: 'a16z'
            });
            assert.ok(invPitch.subject.includes('Big Five'));
            assert.ok(!invPitch.bodyText.includes('78.8% completion rate'));
            assert.ok(!invPitch.bodyText.includes('Clinical Therapist'));

            const acqPitch = leadDiscoveryService.generatePitch('acquisition', {
                recipientName: 'Divestments Team',
                organization: 'YTC Ventures'
            });
            assert.ok(acqPitch.subject.includes('acquisition opportunity'));
            assert.ok(acqPitch.bodyText.includes('Google Play'));
            assert.ok(!acqPitch.bodyText.includes('ready for App Store submission'));
            assert.ok(!invPitch.bodyText.toLowerCase().includes('pre-revenue'));
            assert.ok(!invPitch.bodyText.toLowerCase().includes('early-stage'));
            assert.ok(!acqPitch.bodyText.toLowerCase().includes('pre-revenue'));
            assert.ok(!acqPitch.bodyText.toLowerCase().includes('early-stage'));

            const buyerDraft = buildBuyerOutreachDraft({
                name: 'Adnan Naeem',
                organization: 'Codeway',
                angle: 'Codeway scales consumer AI apps across mobile stores.'
            });
            assert.ok(buyerDraft.subject.includes('Codeway'));
            assert.ok(buyerDraft.body_text.includes('https://twingenie.app'));
            assert.ok(buyerDraft.body_text.includes('https://www.youtube.com/watch?v=Rars0gt4uyc'));
            assert.ok(!buyerDraft.body_text.toLowerCase().includes('pre-revenue'));
            assert.ok(!buyerDraft.body_text.includes('88.7%'));
            assert.ok(!buyerDraft.body_text.includes('71 '));
        });
    });

    describe('Continuous Local & Database Replenishment', () => {
        it('should auto-replenish local queue whenever pending leads fall below minimum buffer', () => {
            const state = { queue: [], history: [] };
            const added = leadDiscoveryService.replenishLocalQueue(state, 'pr', 15);
            assert.strictEqual(added, 15);
            assert.strictEqual(state.queue.length, 15);
            assert.strictEqual(state.queue.filter(q => q.status === 'pending').length, 15);

            // Calling again when buffer is healthy should add 0
            const addedAgain = leadDiscoveryService.replenishLocalQueue(state, 'pr', 15);
            assert.strictEqual(addedAgain, 0);
        });

        it('should verify PR and Investor services retain active catalog queues', () => {
            const prStatus = prOutreachService.getStatus();
            const invStatus = investorOutreachService.getStatus();

            assert.ok(prStatus.pendingInQueue >= 15, `PR queue should be >= 15 (got ${prStatus.pendingInQueue})`);
            assert.ok(invStatus.pendingInQueue >= 15, `Investor queue should be >= 15 (got ${invStatus.pendingInQueue})`);

            assert.strictEqual(prStatus.dailyLimit, 6);
            assert.strictEqual(invStatus.dailyLimit, 3);
        });

        it('reports the durable acquisition queue and never retries a stale catalog contact', async (t) => {
            const priorState = acquisitionCampaignService.state;
            acquisitionCampaignService.state = {
                ...priorState,
                queue: [{ status: 'pending', email: 'old-buyer@example.com' }]
            };
            t.after(() => { acquisitionCampaignService.state = priorState; });

            const previousSend = {
                organization: 'Example Buyer',
                recipient_name: 'Buyer',
                sent_at: '2026-11-11T17:00:00Z',
                resend_id: 'previous-send',
                status: 'sent'
            };
            const responses = [
                { data: [], count: 0 },
                { data: [previousSend], count: 25 },
                { data: null, count: 0 },
                { data: [] }
            ];
            const queries = [];
            t.mock.method(supabaseAdmin, 'from', (table) => {
                assert.strictEqual(table, 'outreach_campaign_leads');
                const response = responses.shift();
                const operations = [];
                queries.push(operations);
                const query = { then: (resolve, reject) => Promise.resolve(response).then(resolve, reject) };
                for (const operation of ['select', 'eq', 'contains', 'not', 'gte', 'order', 'limit', 'range']) {
                    query[operation] = (...args) => {
                        operations.push([operation, ...args]);
                        return query;
                    };
                }
                return query;
            });

            const status = await acquisitionCampaignService.getStatus();
            assert.strictEqual(status.queueAvailable, true);
            assert.strictEqual(status.pendingInQueue, 0);
            assert.strictEqual(status.nextUp, null);
            assert.strictEqual(status.totalSentHistory, 25);
            assert.strictEqual(status.lastSentTimestamp, previousSend.sent_at);
            assert.deepStrictEqual(await acquisitionCampaignService.executeTick(true), {
                action: 'idle', reason: 'no_eligible_buyers'
            });
            assert.strictEqual(queries.length, 4);
            for (const operations of [queries[0], queries[3]]) {
                assert.ok(operations.some(([name, column, value]) =>
                    name === 'contains' && column === 'metadata' && value.email_opt_in === true
                ));
            }
        });
    });
});
