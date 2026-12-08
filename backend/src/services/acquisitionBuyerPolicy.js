import supabaseAdmin from '../config/supabase.js';

const excludedDomains = new Set(['replika.com', 'replika.ai', 'luka.me', 'appmasters.com', 'appmasters.co']);
const nameParts = value => String(value || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}]+/gu) || [];
const genericNames = /\b(team|staff|office|support|contact|info|acquisitions?|corpdev|partners|relations|marketing|founders?|ceo|sales|admin|hello|press|inquiries|enquiries|talent|careers|customer|management|department|board)\b/i;

export function companyDomain(value) {
    const host = String(value || '').toLowerCase().replace(/^www\./, '');
    return /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(host) ? host : '';
}

export function officialPage(value, domain) {
    try {
        const url = new URL(value);
        return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
            (url.hostname === domain || url.hostname.endsWith('.' + domain));
    } catch { return false; }
}

function hasBuyingAuthority(title) {
    const roles = String(title || '').toLowerCase().split(/\s*(?:,|\||;|\s+and\s+|\s+&\s+)\s*/);
    if (/\b(former|ex-|assistant|associate|intern|advis[oe]r|chief of staff|deputy|retired|talent|customer acquisition|user acquisition)\b/i.test(title || '')) return false;
    return roles.some(role => /^(?:(?:co[- ]?)?founder|(?:group )?(?:ceo|chief executive officer)|(?:executive |managing )?partner|managing director|president)$/.test(role) ||
        /^(?:(?:global |group )?(?:head|director|vp|vice president|chief)(?: of)?[ ,:-]+(?:corporate development|m&a|mergers (?:and|&) acquisitions|(?:strategic )?acquisitions)(?: officer)?|chief (?:corporate )?development officer)$/.test(role));
}

export function buyerProblem(buyer = {}) {
    const { domain, name, title } = buyer;
    if (!domain || domain !== companyDomain(domain) || [...excludedDomains].some(d => domain === d || domain.endsWith('.' + d)) ||
        /\b(replika|app\s?masters)\b/i.test(buyer.organization || '')) return 'excluded_or_invalid_company';
    if (typeof name !== 'string' || nameParts(name).length < 2 || genericNames.test(name) ||
        !/^[\p{L}\p{M} .'’\-]+$/u.test(name)) return 'named_person_required';
    if (!hasBuyingAuthority(title)) return 'buying_authority_required';
    if (!officialPage(buyer.roleSourceUrl, domain) || !officialPage(buyer.fitSourceUrl, domain)) return 'official_evidence_required';
    if (![buyer.organization, buyer.fit, buyer.angle].every(s => typeof s === 'string' && s.trim()) ||
        buyer.fit.length < 24 || buyer.angle.length < 24 || [buyer.organization, name, title, buyer.fit, buyer.angle].some(s => /[<>\r\n]/.test(s))) return 'buyer_specific_fit_required';
    if (buyer.intakeUrl && !officialPage(buyer.intakeUrl, domain)) return 'invalid_intake_route';
    return null;
}

// Accept personal business mailboxes matching this verified person's name. Role aliases
// and shared inboxes fail even if someone has entered an executive's full name above.
function isPersonalAddress(email, buyer) {
    const [local, host, extra] = String(email || '').trim().toLowerCase().split('@');
    if (!local || !host || extra !== undefined || !(host === buyer.domain || host.endsWith('.' + buyer.domain)) ||
        !/^[a-z0-9]+(?:[._'-][a-z0-9]+)*$/.test(local) || genericNames.test(local.replace(/[._'-]/g, ' '))) return false;
    const parts = nameParts(buyer.name);
    if (parts.length < 2) return false;
    const first = parts[0], last = parts.at(-1), surname = parts.slice(1).join('');
    const patterns = new Set([first, last, first + last, last + first, first[0] + last,
        first + last[0], first[0] + surname, first + surname, parts.join(''), parts.map(p => p[0]).join('')]);
    return patterns.has(local.replace(/[._'-]/g, ''));
}

export function emailProblem(row, now = Date.now()) {
    const m = row?.metadata || {}, buyer = m.buyer, p = m.permission;
    if (!buyer || buyerProblem(buyer) || m.decision_maker_verified !== true ||
        row.recipient_name !== buyer.name || row.organization !== buyer.organization) return 'unverified_decision_maker';
    if (!isPersonalAddress(row.email, buyer)) return 'personal_business_email_required';
    if (m.email_opt_in !== true || p?.scope !== 'twingenie_acquisition' ||
        !['inbound_request', 'recorded_opt_in'].includes(p.kind) || p.email !== row.email ||
        typeof p.reference !== 'string' || p.reference.trim().length < 5 ||
        !Number.isFinite(Date.parse(p.date)) || Date.parse(p.date) > now) return 'individual_email_permission_required';
    if (p.kind !== 'inbound_request' && !officialPage(m.addressSourceUrl, buyer.domain)) return 'verified_address_source_required';
    return null;
}

export const applyBuyerFlags = query => query.contains('metadata', { email_opt_in: true, decision_maker_verified: true });

export async function eligibleBuyers(maximum = Infinity) {
    const eligible = [], size = 100;
    for (let start = 0; eligible.length < maximum; start += size) {
        const query = supabaseAdmin.from('outreach_campaign_leads')
            .select('id,organization,recipient_name,email,metadata,attempts')
            .eq('campaign_type', 'acquisition').eq('status', 'pending');
        const { data, error } = await applyBuyerFlags(query).order('created_at').order('id').range(start, start + size - 1);
        if (error) throw error;
        for (const row of data || []) if (!emailProblem(row)) eligible.push(row);
        if (!data || data.length < size) break;
    }
    return eligible.slice(0, maximum);
}
