import { createHash } from 'node:crypto';
import { XMLParser } from 'fast-xml-parser';
import supabaseAdmin from '../config/supabase.js';
import { buyerProblem, companyDomain, emailProblem } from './acquisitionBuyerPolicy.js';

const bucket = 'acquisition-research';
const storage = () => supabaseAdmin.storage.from(bucket);
const xml = new XMLParser({ ignoreAttributes: true, processEntities: false });
const topics = ['("wellness app" OR "meditation app")', '("journaling app" OR "journal app")',
    '("AI companion" OR "coaching app")', '("mental wellness" OR "mindfulness app")',
    '("habit tracker" OR "personal development app")', '("mobile app publisher" OR "consumer apps")'];
const shelf = ['guided journaling', 'meditation mindfulness', 'AI companion', 'personal development coaching', 'habit tracker', 'daily reflection'];
const related = /\b(apps?|journaling|meditation|mindfulness|mental wellness|coaching|digital health|companions?)\b/i;
const acquisition = /\b(acquir\w*|acquisitions?|purchases?|buys|bought|merg(?:er|es)|takeover)\b/i;
const clean = s => String(s || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim().slice(0, 420);
const stableKey = s => createHash('sha256').update(s).digest('hex').slice(0, 32);

function webLink(value) {
    try {
        const url = new URL(value);
        if (url.protocol !== 'https:' || url.username || url.password) return null;
        return url.href;
    } catch { return null; }
}

export function readFeed(raw, source) {
    if (/<!DOCTYPE/i.test(raw) || !/<rss[\s>]/i.test(raw)) throw Error('Source did not return an RSS feed');
    const channel = xml.parse(raw).rss?.channel;
    if (!channel || typeof channel !== 'object') throw Error('RSS channel missing');
    const items = Array.isArray(channel.item) ? channel.item : channel.item ? [channel.item] : [];
    return items.flatMap(item => {
        const title = clean(item.title), url = webLink(String(item.link || '').replace(/&amp;/g, '&'));
        if (!url || !acquisition.test(title) || !related.test(title)) return [];
        const date = Date.parse(item.pubDate);
        const headline = title.replace(/\s+-\s+[^-]+$/, '').toLowerCase();
        return [{ id: stableKey('news:' + headline), kind: 'deal_news', title, url, source,
            publishedAt: Number.isFinite(date) ? new Date(date).toISOString() : null }];
    }).sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));
}

export function readPublishers(data) {
    if (!Array.isArray(data.results)) throw Error('Publisher search results missing');
    return data.results.flatMap(row => {
        const url = webLink(row.sellerUrl), product = webLink(row.trackViewUrl), name = clean(row.sellerName);
        if (!url || !product || !name || !(row.userRatingCount >= 1000)) return [];
        const domain = companyDomain(new URL(url).hostname);
        if (!domain || /(?:^|\.)(?:apple\.com|google\.com|blogspot\.com|linktr\.ee|wixsite\.com|notion\.site)$/.test(domain)) return [];
        return [{ id: stableKey('publisher:' + domain), kind: 'adjacent_publisher', organization: name, domain,
            title: clean(row.trackName), url, product, ratings: row.userRatingCount, source: 'Apple US/CA/GB software catalog' }];
    }).sort((a, b) => b.ratings - a.ratings);
}

async function readSource(url, asJson = false) {
    const res = await fetch(url, { signal: AbortSignal.timeout(9000), headers: { 'user-agent': 'TwinGenie buyer research/1.0 (https://twingenie.app)' } });
    if (!res.ok) throw Error('HTTP ' + res.status);
    const chunks = [];
    let length = 0;
    for await (const part of res.body) {
        length += part.length;
        if (length > 1500000) throw Error('Feed too large');
        chunks.push(part);
    }
    const text = Buffer.concat(chunks).toString('utf8');
    return asJson ? JSON.parse(text) : text;
}

function sourceLookups(day) {
    const index = Math.floor(Date.parse(day) / 86400000), theme = index % topics.length;
    const news = new URL('https://news.google.com/rss/search');
    news.search = new URLSearchParams({q: topics[theme] + ' (acquires OR acquired OR acquisition) when:365d', hl: 'en-US', gl: 'US', ceid: 'US:en'}).toString();
    const apple = new URL('https://itunes.apple.com/search');
    apple.search = new URLSearchParams({term: shelf[theme], entity: 'software', country: ['us','ca','gb'][Math.floor(index / topics.length) % 3], limit: '45'}).toString();
    return {
        dealSearch: async () => readFeed(await readSource(news), 'Google News search'),
        companyReleases: async () => readFeed(await readSource('https://www.prnewswire.com/rss/financial-services-latest-news/acquisitions-mergers-and-takeovers-list.rss'), 'PR Newswire'),
        publishers: async () => readPublishers(await readSource(apple, true))
    };
}

function storageStatus(error) {
    return String(error?.statusCode || error?.status || error?.originalError?.status || '');
}
function isMissingObjectError(error) {
    const code = storageStatus(error);
    return code === '404' || code === '400' || /not found|does not exist/i.test(error?.message || '');
}
async function objectAt(path) {
    const { data, error } = await storage().download(path);
    if (error && isMissingObjectError(error)) return null;
    if (error) throw error;
    return JSON.parse(await data.text());
}
async function save(path, data, overwrite = false) {
    const { error } = await storage().upload(path, Buffer.from(JSON.stringify(data)), {
        contentType: 'application/json', cacheControl: '0', upsert: overwrite
    });
    if (error && !overwrite && (storageStatus(error) === '409' || /already exists|duplicate/i.test(error.message))) return false;
    if (error) throw error;
    return true;
}
async function recent(prefix, limit) {
    const { data, error } = await storage().list(prefix, { limit, sortBy: {column: 'created_at', order: 'desc'} });
    if (error) throw error;
    return (await Promise.all(data.filter(f => f.id).map(f => objectAt(prefix + '/' + f.name)))).filter(Boolean);
}

// Each signal has a stable ID across worker restarts. A signal never enters the email queue.
export async function collectResearch(day, lookups, putSignal) {
    const outcomes = await Promise.all(Object.entries(lookups).map(async ([source, lookup]) => {
        try {
            const found = await lookup();
            const unique = [...new Map(found.map(s => [s.id, s])).values()].slice(0, 12);
            let added = 0;
            for (let i = 0; i < unique.length; i += 4) {
                const results = await Promise.all(unique.slice(i, i + 4).map(s => putSignal({...s, discoveredOn: day})));
                added += results.filter(Boolean).length;
            }
            return [source, { ok: true, found: found.length, considered: unique.length, added }];
        } catch (error) { return [source, { ok: false, error: clean(error.message) || 'Source unavailable' }]; }
    }));
    return { day, checkedAt: new Date().toISOString(), sources: Object.fromEntries(outcomes),
        complete: outcomes.every(([,s]) => s.ok), available: outcomes.some(([,s]) => s.ok) };
}

let scan;
export function scanBuyerSources() {
    if (!scan) scan = (async () => {
        const day = new Date().toISOString().slice(0, 10), path = 'runs/' + day + '.json';
        const earlier = await objectAt(path);
        if (earlier?.complete) return earlier;
        const lookups = sourceLookups(day);
        for (const key of Object.keys(lookups)) if (earlier?.sources?.[key]?.ok) delete lookups[key];
        const fresh = await collectResearch(day, lookups, signal => save('signals/' + signal.id + '.json', signal));
        const sources = {...earlier?.sources, ...fresh.sources};
        const result = {...fresh, sources, complete: Object.values(sources).every(s => s.ok), available: Object.values(sources).some(s => s.ok)};
        await save(path, result, true);
        return result;
    })().finally(() => { scan = null; });
    return scan;
}

export async function researchStatus() {
    const [[lastRun], buyers, signals] = await Promise.all([recent('runs', 1), recent('buyers', 25), recent('signals', 30)]);
    return { lastRun: lastRun || null, buyers, signals };
}

function reject(message) { const error = Error(message); error.status = 422; throw error; }

export async function recordBuyer(input = {}) {
    const buyer = Object.fromEntries(['organization','name','title','fit','angle','roleSourceUrl','fitSourceUrl','intakeUrl','routeNote']
        .map(field => [field, String(input[field] || '').trim().slice(0, 800)]));
    buyer.domain = companyDomain(input.domain);
    const problem = buyerProblem(buyer);
    if (problem) reject(problem);
    buyer.verifiedOn = new Date().toISOString();
    await save('buyers/' + buyer.domain + '.json', buyer, true);
    return buyer;
}

export function buildBuyerOutreachDraft(buyer) {
    const firstName = String(buyer.name || 'there').trim().split(/\s+/)[0] || 'there';
    return {
        subject: 'TwinGenie × ' + buyer.organization + ' — AI mobile & longitudinal-memory IP acquisition opportunity',
        body_text: 'Hi ' + firstName + ',\n\n' + buyer.angle +
            '\n\nI built TwinGenie (https://twingenie.app) — a production consumer AI self-reflection companion live on Google Play and web, powered by a 35-question Big Five personality engine, PostgreSQL + pgvector longitudinal memory, multi-provider LLM routing, and Flutter/Next.js/Node.js infrastructure (eliminating 9-12 months of full-stack AI engineering R&D).' +
            '\n\nThis 107-second product walkthrough shows the onboarding, chat, and Life Coach in action: https://www.youtube.com/watch?v=Rars0gt4uyc' +
            '\n\nWe are selectively evaluating a 100% IP, codebase, domain, and store-asset acquisition for a team with consumer distribution. Would a brief 10-minute diligence call or reviewing our technical brief be useful?\n\nAshwani Kumar\nFounder, TwinGenie\nashwani@twingenie.app'
    };
}

export async function recordPermission(input = {}) {
    const domain = companyDomain(input.domain);
    const buyer = domain && await objectAt('buyers/' + domain + '.json');
    if (!buyer) reject('verified_buyer_required');
    const email = String(input.email || '').trim().toLowerCase();
    const metadata = { buyer, addressSourceUrl: input.addressSourceUrl || null, decision_maker_verified: true, email_opt_in: true, permission: input.permission };
    const draft = buildBuyerOutreachDraft(buyer);
    const row = { campaign_type: 'acquisition', status: 'pending', email, organization: buyer.organization,
        recipient_name: buyer.name, role_or_focus: buyer.title, metadata,
        subject: draft.subject,
        body_text: draft.body_text };
    const problem = emailProblem(row);
    if (problem) reject(problem);
    const { data: history, error: historyError } = await supabaseAdmin.from('outreach_campaign_leads')
        .select('email,status,campaign_type,organization,resend_id').or('email.eq.' + email + ',email.ilike.*@' + domain);
    if (historyError) throw historyError;
    if ((history || []).some(r => (r.email === email && ['unsubscribed', 'bounced'].includes(r.status)) ||
        (r.campaign_type === 'acquisition' && (r.resend_id || ['sending','unsubscribed','sent'].includes(r.status))))) reject('previous_contact_or_suppression');
    const { data, error } = await supabaseAdmin.from('outreach_campaign_leads')
        .upsert(row, { onConflict: 'campaign_type,email', ignoreDuplicates: true }).select('id');
    if (error) throw error;
    return { queued: Boolean(data?.length), reason: data?.length ? 'verified_permission' : 'already_recorded' };
}
