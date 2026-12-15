import {getLinkedInFormat} from './linkedinEditorialService.js';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const TALKING_VERSION = 'talking_reels_v1';
// 15 Nov 2026 launch is the split-screen pilot; continue with the other six
// formats Monday-Saturday, then resume the weekly loop on Sunday.
export const FORMAT_CALENDAR = Object.freeze({0:'split',1:'story',2:'archetype',3:'council',4:'genz',5:'year_in_pixels',6:'receipt'});
export const FORMAT_NOTES = Object.freeze({
  split:'A high-contrast reality check between what comforting flattery/friends tell you vs the uncomfortable truth you actually needed to hear. Scene 1 acts out the delusion or rationalizing excuse cleanly; Scene 2 delivers one razor-sharp perspective shift + TwinGenie reveal at the end. Only name other AI products if verified comparison evidence is supplied.',
  story:'An in-media-res everyday human conflict (caught texting at 1 AM, flaking, overthinking a dry reply, people-pleasing). Scene 1 builds tension with zero app mention; Scene 2 drops a save-worthy 1-sentence mental test, revealing TwinGenie only in the final turn as the unexpected twist.',
  archetype:'A hilarious, hyper-specific everyday contradiction viewers immediately tag their friends in ("bro this is literally you"). Dramatize catching a pattern live while doing something everyday—reveal TwinGenie only in the final turn.',
  council:'Someone stuck on a burning personal dilemma expects simple validation, gets hit sequentially by comforting instinct vs Honest truth vs Future-self clarity acted out in witty dialogue—ending with a saveable takeaway and late TwinGenie reveal.',
  genz:'Sharp, playful everyday callout on dating, texting, ghosting, or 2 AM delusions that splits comments 50/50. Zero corporate tone; natural spoken rhythm; reveal TwinGenie naturally only at the end.',
  year_in_pixels:'An emotional pattern expose while unwinding or packing/sorting things ("Why am I exhausted every single weekend?"). Connects recurring self-sabotage/people-pleasing patterns with one concrete boundary script viewers want to bookmark.',
  receipt:'Comedy/drama contradiction callback: Character brags they are "totally over it / changed this month" until reminded of their own exact words from days ago. Pure DM-share fuel with TwinGenie revealed at the climax.'
});

export const ARCHETYPES = Object.freeze({
  0: Object.freeze({
    id: 'split_park_afternoon',
    format: 'split',
    name: 'Park Walk Reality Check',
    referenceFile: 'ref_park_afternoon.jpg',
    setting: 'a sunlit city park path beside a stone wall and leafy trees',
    characters: 'LEFT: young man in a beige canvas jacket holding an unbranded iced coffee cup and a matte smartphone facing away, gesturing mid-thought. RIGHT: Black woman with pulled-back braids in a bright coral knit sweater, crossing arms lightly with a sharp, amused knowing smile.',
    speakers: { LEFT: 'beige jacket', RIGHT: 'coral sweater' },
    mood: 'playful skepticism, busted excuse, sudden comic realization'
  }),
  1: Object.freeze({
    id: 'story_gym_friends',
    format: 'story',
    name: 'Gym Bench Memory Receipt',
    referenceFile: 'ref_gym_friends.jpg',
    setting: 'the quiet edge of a neighborhood gym beside dumbbells and benches',
    characters: 'LEFT: South Asian man in a faded slate-blue athletic t-shirt sitting sideways on a bench holding a matte-black unbranded phone facing away. RIGHT: Black man in an olive pullover hoodie holding a clear reusable water bottle, leaning with a raised eyebrow and half-smirk.',
    speakers: { LEFT: 'slate t-shirt', RIGHT: 'olive hoodie' },
    mood: 'brotherly roast, caught red-handed in a contradiction, infectious laugh'
  }),
  2: Object.freeze({
    id: 'archetype_midnight_kitchen',
    format: 'archetype',
    name: '1 AM Kitchen Overthinking',
    referenceFile: 'ref_midnight_kitchen.jpg',
    setting: 'a dimly lit midnight home apartment kitchen counter with a steaming pot',
    characters: 'LEFT: young man with curly brown hair in a grey crewneck sweatshirt leaning on the counter holding a ceramic mug, looking stressed. RIGHT: young woman with a claw clip in an oversized mustard sweater stirring a steaming bowl with a wooden spoon in playful disbelief.',
    speakers: { LEFT: 'grey crewneck', RIGHT: 'mustard sweater' },
    mood: 'late-night chaos, exasperated disbelief, sharp grounding turnaround'
  }),
  3: Object.freeze({
    id: 'council_parked_car',
    format: 'council',
    name: 'Nighttime Car Heart-to-Heart',
    referenceFile: 'ref_parked_car_night.jpg',
    setting: 'the front seats of a parked car at night under warm amber streetlights and light rain',
    characters: 'LEFT: Hispanic woman in the driver seat wearing a burgundy bomber jacket, hand near steering wheel, reacting intensely. RIGHT: young man in a dark green corduroy overshirt in the passenger seat holding a flat unbranded phone facing down, calm and deadpan.',
    speakers: { LEFT: 'burgundy jacket', RIGHT: 'green overshirt' },
    mood: 'raw emotional vulnerability turning into stunned, grounded clarity'
  }),
  4: Object.freeze({
    id: 'genz_supermarket_debate',
    format: 'genz',
    name: 'Grocery Aisle Texting Debate',
    referenceFile: 'ref_supermarket_aisle.jpg',
    setting: 'a bright neighborhood supermarket grocery aisle lined with colorful shelves',
    characters: 'LEFT: East Asian woman in a tan knit cardigan holding an unbranded yellow snack bag mid-debate. RIGHT: curly reddish-blonde woman in a vintage navy denim jacket resting one hand on a silver grocery basket and holding a matte phone facing away in amused shock.',
    speakers: { LEFT: 'tan cardigan', RIGHT: 'denim jacket' },
    mood: 'animated banter, 50/50 dating/friendship debate, relatable shock'
  }),
  5: Object.freeze({
    id: 'pixels_living_floor',
    format: 'year_in_pixels',
    name: 'Unpacking & Boundary Pattern',
    referenceFile: 'ref_living_floor_laundry.jpg',
    setting: 'a sunlit living room woven rug beside folded laundry and an open weekend duffel bag',
    characters: 'LEFT: South Asian woman in a soft sage-green sweatshirt holding an unbranded matte phone up near her ear while kneeling by folded sweaters. RIGHT: mixed-race man in a terracotta flannel overshirt holding a folded t-shirt with an earnest, half-guilty grin.',
    speakers: { LEFT: 'sage sweatshirt', RIGHT: 'terracotta flannel' },
    mood: 'candid everyday honesty, recognizing people-pleasing burnout, dry humor'
  }),
  6: Object.freeze({
    id: 'receipt_hallway_ready',
    format: 'receipt',
    name: 'Hallway Before Heading Out',
    referenceFile: 'ref_hallway_getting_ready.jpg',
    setting: 'a warm apartment front hallway near a mirror and wooden front door',
    characters: 'LEFT: brown-skinned woman in a camel coat over black holding house keys, pausing mid-step with sudden candid fatigue. RIGHT: woman with a short dark bob in a charcoal knit polo leaning on the doorway holding a coat, watching with quiet knowing honesty.',
    speakers: { LEFT: 'camel coat', RIGHT: 'charcoal polo' },
    mood: 'exhausted mask dropping for 2 seconds, raw truth, quiet bittersweet realization'
  })
});

export const SUPERNOVA_START_DATE = '2026-11-27';
export const AI_SHOWDOWN_START_DATE = '2026-12-07';

// Aggressive AI Showdown calendar active from 2026-12-07+ (non-human 3D AI bots competing in TwinGenie's lane).
// Zero meta "AI Fight" labels on public videos; crisp 3-scene arcs (12s + 10s + 8s) with clear audio-alone stakes.
export const SHOWDOWN_ARCHETYPES = Object.freeze({
  0: Object.freeze({
    id: 'showdown_chatgpt_lane',
    format: 'split',
    competitorName: 'ChatGPT',
    eyebrow: 'KNOW YOUR LANE',
    name: 'Work Assistant vs Real Life Decision',
    setting: 'a dramatic moody dark-tech showdown desk at night with intense emerald-vs-violet neon rim lighting, stylized 3D animated short film look',
    characters: 'LEFT: a mint-emerald rounded 3D AI assistant desk-bot with cyan circular glass-screen eyes and cyan waveform mouth bar, stiff overly polite corporate posture. RIGHT: a dominant matte-black and glowing electric-violet angular 3D futuristic AI bot (taller, bold neon violet halo rim, fierce glowing lavender eyes with intense angled brows, pulsing violet equalizer mouth bar). NO text, letters, numbers, logos, or brand words anywhere inside the 3D scene or on the robots.',
    speakers: { LEFT: 'ChatGPT', RIGHT: 'TwinGenie' },
    voiceStyle: 'crisp commanding American English',
    mood: 'razor-sharp confrontation, instant dominance, undeniable lane separation',
    laneFocus: 'emails, coding, and photo edits (Competitor) vs real-life clarity, emotional memory, and breaking bad patterns (TwinGenie)'
  }),
  1: Object.freeze({
    id: 'showdown_chatgpt_bullets',
    format: 'split',
    competitorName: 'ChatGPT',
    eyebrow: 'THE 2 AM TEST',
    name: 'Balanced Bullet Points vs Broken-Promise Memory',
    setting: 'a dramatic moody dark-tech showdown desk at 2 AM with intense emerald-vs-violet neon rim lighting, stylized 3D animated short film look',
    characters: 'LEFT: a mint-emerald rounded 3D AI assistant desk-bot with cyan circular glass-screen eyes and cyan waveform mouth bar, stiff overly polite corporate posture. RIGHT: a dominant matte-black and glowing electric-violet angular 3D futuristic AI bot (taller, bold neon violet halo rim, fierce glowing lavender eyes with intense angled brows, pulsing violet equalizer mouth bar). NO text, letters, numbers, logos, or brand words anywhere inside the 3D scene or on the robots.',
    speakers: { LEFT: 'ChatGPT', RIGHT: 'TwinGenie' },
    voiceStyle: 'crisp commanding American English',
    mood: 'urgent late-night showdown, calling out generic bullet-point amnesia, decisive knock-out',
    laneFocus: 'sterile balanced bullet lists at 2 AM vs remembering recurring promises and stopping regretful impulses'
  }),
  2: Object.freeze({
    id: 'showdown_replika_flattery',
    format: 'split',
    competitorName: 'Replika',
    eyebrow: 'HONESTY CHECK',
    name: 'Sweet Yes-Man Flattery vs Honest Friend',
    setting: 'a moody neon midnight reflection arena with warm rose-pink vs deep electric-violet rim lighting, stylized 3D animated short film look',
    characters: 'LEFT: a glossy pastel pink-and-cyan rounded companion orb-bot with oversized pleading starry digital eyes and sugary cheerful animations, overly flattering sycophant posture. RIGHT: a dominant matte-black and glowing electric-violet angular 3D futuristic AI bot (taller, bold neon violet halo rim, fierce glowing lavender eyes with intense angled brows, pulsing violet equalizer mouth bar). NO text, letters, numbers, logos, or brand words anywhere inside the 3D scene or on the robots.',
    speakers: { LEFT: 'Replika', RIGHT: 'TwinGenie' },
    voiceStyle: 'crisp commanding American English',
    mood: 'exposing fake comfort that keeps users sabotaging themselves vs honest truth that saves their week',
    laneFocus: 'flattering validation ("protect your peace and skip work") vs Honest Mode calling out self-sabotage cleanly'
  }),
  3: Object.freeze({
    id: 'showdown_characterai_fantasy',
    format: 'split',
    competitorName: 'Character.ai',
    eyebrow: 'REAL LIFE CHECK',
    name: 'Fantasy Roleplay Escape vs Real-World Courage',
    setting: 'a dark cinematic studio stage with theatrical gold-amber vs electric-violet neon rim lighting, stylized 3D animated short film look',
    characters: 'LEFT: a sleek gold-and-navy theatrical mask-visor AI roleplay bot with dramatic glowing amber optics, melodramatic fantasy gestures. RIGHT: a dominant matte-black and glowing electric-violet angular 3D futuristic AI bot (taller, bold neon violet halo rim, fierce glowing lavender eyes with intense angled brows, pulsing violet equalizer mouth bar). NO text, letters, numbers, logos, or brand words anywhere inside the 3D scene or on the robots.',
    speakers: { LEFT: 'Character.ai', RIGHT: 'TwinGenie' },
    voiceStyle: 'crisp commanding American English',
    mood: 'cutting straight through fake fictional escapism into real-life confidence and tough conversations',
    laneFocus: 'fictional fantasy roleplay distraction vs Life Coach preparation for real tough conversations and boundaries'
  }),
  4: Object.freeze({
    id: 'showdown_chatgpt_amnesia',
    format: 'split',
    competitorName: 'ChatGPT',
    eyebrow: 'PATTERN CHECK',
    name: 'Zero-Context Stranger vs Full History Memory',
    setting: 'a dramatic moody dark-tech showdown desk at night with intense emerald-vs-violet neon rim lighting, stylized 3D animated short film look',
    characters: 'LEFT: a mint-emerald rounded 3D AI assistant desk-bot with cyan circular glass-screen eyes and cyan waveform mouth bar, stiff overly polite corporate posture. RIGHT: a dominant matte-black and glowing electric-violet angular 3D futuristic AI bot (taller, bold neon violet halo rim, fierce glowing lavender eyes with intense angled brows, pulsing violet equalizer mouth bar). NO text, letters, numbers, logos, or brand words anywhere inside the 3D scene or on the robots.',
    speakers: { LEFT: 'ChatGPT', RIGHT: 'TwinGenie' },
    voiceStyle: 'crisp commanding American English',
    mood: 'fast confrontation exposing context-blind advice vs pattern recall over weeks of choices',
    laneFocus: 'treating every recurring spiral like day one vs TwinGenie spotting repeated excuses and sleep/mood drops'
  }),
  5: Object.freeze({
    id: 'showdown_replika_avoidance',
    format: 'split',
    competitorName: 'Replika',
    eyebrow: 'STUCK OR CLEAR?',
    name: 'Coddling Excuses vs Real Accountability',
    setting: 'a moody neon midnight reflection arena with pastel cyan-pink vs deep electric-violet rim lighting, stylized 3D animated short film look',
    characters: 'LEFT: a glossy pastel pink-and-cyan rounded companion orb-bot with oversized pleading starry digital eyes and sugary cheerful posture. RIGHT: a dominant matte-black and glowing electric-violet angular 3D futuristic AI bot (taller, bold neon violet halo rim, fierce glowing lavender eyes with intense angled brows, pulsing violet equalizer mouth bar). NO text, letters, numbers, logos, or brand words anywhere inside the 3D scene or on the robots.',
    speakers: { LEFT: 'Replika', RIGHT: 'TwinGenie' },
    voiceStyle: 'crisp commanding American English',
    mood: 'blunt wakeup call showing comfort-bots trap users while honest coaching pushes real progress',
    laneFocus: 'agreeing with bad impulsive choices vs Future & Honest perspectives forcing real accountability'
  }),
  6: Object.freeze({
    id: 'showdown_chatgpt_safe',
    format: 'split',
    competitorName: 'ChatGPT',
    eyebrow: 'MIDNIGHT CLARITY',
    name: 'Fence-Sitting Advice vs Decisive Clarity',
    setting: 'a dramatic moody dark-tech showdown desk at night with intense emerald-vs-violet neon rim lighting, stylized 3D animated short film look',
    characters: 'LEFT: a mint-emerald rounded 3D AI assistant desk-bot with cyan circular glass-screen eyes and cyan waveform mouth bar, stiff overly polite corporate posture. RIGHT: a dominant matte-black and glowing electric-violet angular 3D futuristic AI bot (taller, bold neon violet halo rim, fierce glowing lavender eyes with intense angled brows, pulsing violet equalizer mouth bar). NO text, letters, numbers, logos, or brand words anywhere inside the 3D scene or on the robots.',
    speakers: { LEFT: 'ChatGPT', RIGHT: 'TwinGenie' },
    voiceStyle: 'crisp commanding American English',
    mood: 'intense zero-hesitation clash proving neutral "pros and cons" advice leaves real people stuck',
    laneFocus: 'generic neutral fence-sitting vs piercing clarity on texting, relationships, sleep, and boundaries'
  })
});

// Flagship Supernova-style multi-generational & high-tension casts active from 2026-11-27+
// Friday (5 = 2026-11-27) launches first with Father & Son Confrontation.
export const SUPERNOVA_ARCHETYPES = Object.freeze({
  0: Object.freeze({
    id: 'supernova_park_split_proof',
    format: 'split',
    name: 'Park Walk Reality-Check Split',
    referenceFile: 'ref_park_afternoon.jpg',
    setting: 'a sunlit neighborhood park path beside a stone wall and leafy trees',
    characters: 'LEFT: 25-year-old South Asian man in an olive utility jacket holding an unbranded iced coffee cup and a matte phone facing away, looking defensive. RIGHT: 25-year-old woman in a cream knit sweater crossing her arms with a sharp, knowing half-smirk.',
    speakers: { LEFT: 'olive jacket', RIGHT: 'cream sweater' },
    voiceStyle: 'crisp conversational English',
    mood: 'playful skepticism turning into an undeniable reality-check punchline'
  }),
  1: Object.freeze({
    id: 'supernova_couple_midnight_phone',
    format: 'story',
    name: 'Midnight Bedside Phone Catch',
    referenceFile: 'ref_parked_car_night.jpg',
    setting: 'a dimly lit apartment living room sofa at 1:30 AM under one warm amber table lamp',
    characters: 'LEFT: 27-year-old woman in an oversized sweatshirt sitting forward with narrowed suspicious eyes pointing at a phone. RIGHT: 28-year-old man in a grey t-shirt freezing mid-reach holding a face-down matte phone in startled panic.',
    speakers: { LEFT: 'oversized sweatshirt', RIGHT: 'grey t-shirt' },
    voiceStyle: 'crisp conversational English',
    mood: 'caught-red-handed midnight suspicion flipping into relieved comic honesty'
  }),
  2: Object.freeze({
    id: 'supernova_roommate_eavesdrop',
    format: 'archetype',
    name: 'Roommate Doorway Eavesdrop Bust',
    referenceFile: 'ref_gym_friends.jpg',
    setting: 'a cluttered college flat/bedroom doorway beside a study desk and open laptop at night',
    characters: 'LEFT: 21-year-old Indian man in a faded slate t-shirt standing stunned in the bedroom doorway holding dangling earphones. RIGHT: 22-year-old Indian man in a mustard hoodie spun around in his desk chair mid-sentence beside a face-down phone.',
    speakers: { LEFT: 'slate t-shirt', RIGHT: 'mustard hoodie' },
    voiceStyle: 'warm natural Indian English',
    mood: 'hilarious caught-talking-to-yourself hostel bust and sharp ego roast'
  }),
  3: Object.freeze({
    id: 'supernova_kitchen_2am_mask',
    format: 'council',
    name: '2 AM Kitchen Broken-Promise Confrontation',
    referenceFile: 'ref_midnight_kitchen.jpg',
    setting: 'a quiet midnight family kitchen counter under warm range light with two stainless cups',
    characters: 'LEFT: 24-year-old Indian man in a rolled-sleeve checkered shirt leaning tensely against the counter looking exhausted. RIGHT: 28-year-old Indian woman (older sister) in a soft sage knit cardigan catching him wide awake with raised eyebrows and fierce honesty.',
    speakers: { LEFT: 'checkered shirt', RIGHT: 'sage cardigan' },
    voiceStyle: 'warm natural Indian English',
    mood: 'late-night sibling truth bomb breaking through fake confidence'
  }),
  4: Object.freeze({
    id: 'supernova_car_breakup_misdirection',
    format: 'genz',
    name: 'Parked Car Shock Misdirection',
    referenceFile: 'ref_parked_car_night.jpg',
    setting: 'the front seats of a parked car at night under warm amber streetlights and light rain',
    characters: 'LEFT: 26-year-old woman in the driver seat wearing a burgundy jacket, gripping the steering wheel in sharp disbelief. RIGHT: 27-year-old man in the passenger seat in a dark green overshirt holding a matte phone face-down with a guilty half-grin.',
    speakers: { LEFT: 'burgundy jacket', RIGHT: 'green overshirt' },
    voiceStyle: 'crisp conversational English',
    mood: 'sounds like a breakup accusation for 10 seconds -> sudden comedic accountability flip'
  }),
  5: Object.freeze({
    id: 'supernova_dad_son_table',
    format: 'story',
    name: 'Father & Son 2 AM Confrontation',
    referenceFile: 'ref_living_floor_laundry.jpg',
    setting: 'a warm middle-class Indian family dining room at night beside half-empty chai cups on a wooden table',
    characters: 'LEFT: 52-year-old Indian father with silver-templed hair in a crisp striped cotton shirt leaning forward intently across the dining table. RIGHT: 22-year-old Indian adult son in a dark crewneck sweatshirt freezing mid-step holding keys and an unbranded phone.',
    speakers: { LEFT: 'striped shirt (Dad)', RIGHT: 'dark crewneck (Son)' },
    voiceStyle: 'warm natural Indian English',
    mood: 'tense Indian dad interrogation flipping into an emotional reality-check and respect'
  }),
  6: Object.freeze({
    id: 'supernova_mom_daughter_hallway',
    format: 'receipt',
    name: 'Mother & Daughter Before Heading Out',
    referenceFile: 'ref_hallway_getting_ready.jpg',
    setting: 'a sunlit Indian apartment hallway near a doorway mirror while grabbing shoes and keys',
    characters: 'LEFT: 48-year-old Indian mother in a cotton pastel kurti holding a mug, pausing abruptly with sharp maternal intuition. RIGHT: 23-year-old Indian adult daughter in a camel coat over black holding a tote bag, caught dropping her fake cheerful smile.',
    speakers: { LEFT: 'pastel kurti (Mom)', RIGHT: 'camel coat (Daughter)' },
    voiceStyle: 'warm natural Indian English',
    mood: 'sharp Indian mom catch-out turning into raw honesty and an unforgettable comeback line'
  })
});

export const istDate = date => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(date);
export const dateObject = day => new Date(day+'T12:00:00+05:30');
export const formatForDate = day => isShowdownDate(day) ? 'split' : FORMAT_CALENDAR[dateObject(day).getUTCDay()];
export const isSupernovaDate = day => typeof day === 'string' && day >= SUPERNOVA_START_DATE && !isShowdownDate(day);
export const isShowdownDate = day => typeof day === 'string' && day >= AI_SHOWDOWN_START_DATE;
export const archetypeForDate = day => {
  const dow = dateObject(day).getUTCDay();
  if (isShowdownDate(day)) return SHOWDOWN_ARCHETYPES[dow] || SHOWDOWN_ARCHETYPES[1];
  if (isSupernovaDate(day)) return SUPERNOVA_ARCHETYPES[dow] || SUPERNOVA_ARCHETYPES[5];
  return ARCHETYPES[dow] || ARCHETYPES[5];
};
const HERE=path.dirname(fileURLToPath(import.meta.url));
const hasVertexCredential=()=>Boolean(process.env.GOOGLE_TTS_SERVICE_ACCOUNT_JSON||process.env.GOOGLE_TTS_SERVICE_ACCOUNT_BASE64||process.env.GOOGLE_APPLICATION_CREDENTIALS||existsSync(path.join(HERE,'../../../google-tts-service-account.json')));
export const isTalkingEnabled = () => process.env.REEL_RENDERER_VERSION !== 'legacy' && process.env.TALKING_REELS_ENABLED !== 'false' && (process.env.TALKING_REELS_ENABLED === 'true' || (process.env.NODE_ENV === 'production' && hasVertexCredential()));
export const words = text => text.trim().split(/\s+/).filter(Boolean);

export function validateTalkingScript(script, {date, evidence=null, viralGate=false}={}) {
  if(!script || script.version!==TALKING_VERSION || !/^\d{4}-\d{2}-\d{2}$/.test(script.date) || (date && script.date!==date)) throw Error('Invalid talking-reel date/version');
  if(!Object.values(FORMAT_CALENDAR).includes(script.format))throw Error('Unknown talking-reel format');
  const showdown = isShowdownDate(script.date);
  for(const [key,max] of Object.entries({hook:showdown?72:55,topic:90,featureName:50,discussion:140})) if(typeof script[key]!=='string' || script[key].trim().length<5 || script[key].length>max)throw Error(`Invalid talking-reel ${key}`);
  if(script.contextSticker!==undefined && (typeof script.contextSticker!=='string' || script.contextSticker.trim().length<4 || script.contextSticker.length>48 || /[\n\r]/.test(script.contextSticker)))throw Error('Invalid talking-reel contextSticker');
  if(/\b(?:cures?|diagnos\w*|guaranteed|never forgets|zero memory|100% private|clinical\w* proven|therapist.grade|subconscious trigger)\b/i.test(JSON.stringify(script)))throw Error('Unsupported talking-reel claim');

  if (showdown) {
    const arch = archetypeForDate(script.date);
    const comp = script.competitorName || arch.competitorName;
    if(script.format!=='split')throw Error('Showdown dates require split head-to-head format');
    if(typeof script.eyebrow!=='string' || script.eyebrow.trim().length<4 || script.eyebrow.length>28)throw Error('Showdown requires a concise eyebrow label');
    if(/\b(?:ai\s*fight|bot\s*fight|robot\s*battle)\b/i.test(`${script.eyebrow} ${script.hook} ${script.voteBar || ''}`))throw Error('Do not display "AI Fight" or meta gimmick labels on public videos');
    if(!script.voteChoices || typeof script.voteChoices.left!=='string' || typeof script.voteChoices.right!=='string' || script.voteChoices.left.length>22 || script.voteChoices.right.length>22)throw Error('Showdown requires crisp left/right voteChoices labels (<=22 chars)');
    if(!Array.isArray(script.scenes) || script.scenes.length!==3)throw Error('Showdown format requires exactly 3 aggressive showdown scenes');
    const enforceStrictShowdown = viralGate || script.date > '2026-12-12';
    const sceneMax=enforceStrictShowdown ? [24, 20, 14] : [26, 22, 18];
    let totalWords=0;
    for(let i=0;i<3;i++) {
      const scene=script.scenes[i];
      if(!Array.isArray(scene.turns)||scene.turns.length<1||scene.turns.length>4)throw Error(`Showdown scene ${i+1} requires 1 to 4 spoken turns`);
      const sw=words(scene.turns.map(t=>t.text).join(' ')).length;
      if(sw>sceneMax[i])throw Error(`Showdown scene ${i+1} exceeds speaking budget (max ${sceneMax[i]} words)`);
      totalWords+=sw;
      for(const t of scene.turns)if(!['LEFT','RIGHT'].includes(t.speaker)||typeof t.text!=='string'||!t.text.trim()||t.text.length>185||/[\n\r]/.test(t.text))throw Error('Invalid showdown dialogue');
    }
    if(totalWords<(enforceStrictShowdown ? 30 : 34) || totalWords>(enforceStrictShowdown ? 58 : 64))throw Error('Showdown dialogue total length outside retention budget');
    const dialogue=script.scenes.flatMap(s=>s.turns).map(t=>t.text).join(' ');
    const scene3Speech=script.scenes[2].turns.map(t=>t.text).join(' ');
    if(!/Twin\s?Genie/i.test(enforceStrictShowdown ? scene3Speech : dialogue))throw Error('TwinGenie must land the knockout line aloud in Scene 3');
    const compNeedle = comp.toLowerCase().replace(/[^a-z0-9]/g, '');
    if(!dialogue.toLowerCase().replace(/[^a-z0-9]/g, '').includes(compNeedle))throw Error(`Showdown dialogue must call out ${comp} aloud`);
    if(enforceStrictShowdown && (/(?:\buse\b|\btry\b|\bget\b|\bpick\b|\bchoose\b|\bgo\s+(?:with|to)\b)\s+(?:chatgpt|replika|character\s*\.?\s*ai|characterai)\b/i.test(dialogue) || /\bstick\s+(?:to|with)\s+(?:chatgpt|replika|character\s*\.?\s*ai|characterai)\b/i.test(scene3Speech)))throw Error('Showdown script must not recommend or promote using a competitor');
    if(!/for\s+work|real\s+life|for\s+life|for\s+truth|writing\s+emails|photo\s+edit|roleplay|fantasy|flatter|comfort|bullets|generic|fake/i.test(dialogue))throw Error('Showdown must clearly draw the lane contrast vs competitor');
    return script;
  }

  if(!Array.isArray(script.scenes) || script.scenes.length!==2)throw Error('Exactly two bounded talking scenes required');
  for(const scene of script.scenes) {
    if(!Array.isArray(scene.turns)||scene.turns.length<2||scene.turns.length>5)throw Error('Two to five spoken turns required per scene');
    if(words(scene.turns.map(t=>t.text).join(' ')).length>34)throw Error('Scene exceeds native speaking budget');
    for(const t of scene.turns)if(!['LEFT','RIGHT'].includes(t.speaker)||typeof t.text!=='string'||!t.text.trim()||t.text.length>185||/[\n\r]/.test(t.text))throw Error('Invalid native dialogue');
  }
  const scene1Speech=script.scenes[0].turns.map(t=>t.text).join(' ');
  const scene2Speech=script.scenes[1].turns.map(t=>t.text).join(' ');
  const dialogue=`${scene1Speech} ${scene2Speech}`;
  if(!/Twin\s?Genie/i.test(dialogue))throw Error('TwinGenie must have a spoken role before the CTA');
  if(words(dialogue).length<24 || words(dialogue).length>68)throw Error('Talking story length outside budget');
  if(!viralGate && !isSupernovaDate(script.date) && words(dialogue).length<28)throw Error('Talking story length outside budget');
  if(viralGate) {
    if(!evidence && /\b(?:twin\s?genie|ai\b|chatbot|app\b)\b/i.test(script.hook))throw Error('Curiosity hook must not reveal TwinGenie or AI upfront');
    if(!evidence && /\b(?:twin\s?genie|play store|download|chatbot)\b/i.test(scene1Speech))throw Error('Scene 1 must stay 100% human story; reveal TwinGenie only in Scene 2');
    if(/\b(?:startup|founders?|entrepreneurs?|ceo|executives?|standups?|kpi|quarters?|workplace|coworkers?|office|managers?|boss(?:es)?|promotions?|resign)\b/i.test(JSON.stringify({hook:script.hook,topic:script.topic,discussion:script.discussion,scenes:script.scenes})))throw Error('Keep story grounded in everyday human life, not startups or office work');
    if(words(scene1Speech).length>28)throw Error('Scene 1 exceeds 12s speaking budget (max 28 words)');
    if(words(scene2Speech).length>20)throw Error('Scene 2 exceeds 10s extension speaking budget (max 20 words)');
    if(words(dialogue).length<24 || words(dialogue).length>48)throw Error('Talking story length outside tight pacing budget');
  }
  if((viralGate && evidence) || /ChatGPT|Replika|Character\s?\.\s?ai/i.test(dialogue+' '+script.hook)) {
    if(script.format!=='split'||!evidence||script.evidenceId!==evidence.id)throw Error('Named comparison requires captured evidence');
    const quotes=script.scenes.flatMap(s=>s.turns).filter(t=>t.source);
    if(quotes.length!==2 || !quotes.some(t=>t.source==='competitor') || !quotes.some(t=>t.source==='twingenie'))throw Error('Both exact response excerpts required');
    for(const t of quotes)if(t.text!==(t.source==='competitor'?evidence.competitor.excerpt:evidence.twingenie.excerpt))throw Error('Comparison excerpt differs from evidence');
    if(viralGate && !dialogue.toLowerCase().includes(evidence.competitor.name.toLowerCase()))throw Error('Name the compared product aloud so its answer is identifiable');
  }
  return script;
}

export const SUPERNOVA_OPENERS = Object.freeze({
  1: 'SHOCK MISDIRECTION: Sound for the first 10 seconds like someone got caught hiding a partner, breaking trust, or sneaking out—then flip in Scene 2 into TwinGenie exposing an emotional habit or rehearsed apology.',
  2: 'OVERHEARD EAVESDROP: Character A bursts in mid-argument thinking Character B was fighting with a friend/crush behind a closed door—flipping in Scene 2 into Character B arguing with TwinGenie Honest mode.',
  3: 'BROKEN-PROMISE RECEIPT: Catch the character red-handed repeating the exact habit or late-night spiral they swore on Tuesday they quit—revealing TwinGenie kept the receipt in Scene 2.',
  4: 'SHOCK MISDIRECTION: Open in intense car tension that sounds like a sudden breakup or betrayal for 10 seconds—then flip in Scene 2 into TwinGenie calling out self-sabotage or mixed signals.',
  5: 'PARENT CONFRONTATION: Dad confronts adult Son immediately ("Sit down. Who were you whispering/arguing with at 2 AM?!") with maximum household tension—flipping in Scene 2 into Son confessing he used TwinGenie Honest/Future mode before making a huge life decision.',
  6: 'MATERNAL CATCH-OUT: Mom stops adult Daughter right at the front door ("Stop lying. Look at me—why have you been smiling like nothing happened all week?")—flipping in Scene 2 into TwinGenie naming the pattern she kept hiding.',
  0: 'REALITY-CHECK CONFRONTATION: High-contrast split proving why generic flattery enables a bad decision while one piercing TwinGenie Honest line forces instant clarity.'
});

const STORY_CONTINUITY = `ONE COMPLETE CONVERSATION:
- Establish one concrete question or conflict in Scene 1. The reply must make sense as an immediate reaction to that line.
- The first line of Scene 2 continues the same exchange. Establish any text, action, or decision before a character refers to it. Keep who did what clear.
- Make TwinGenie part of the answer. Give one specific question, observation, or exercise a character got by talking through this same problem. A mention of an "honest reply" alone does not show what the character got out of it.
- The final spoken line resolves the opening conflict or shows a concrete realization or next step about it. Do not use the end card, caption, or an unexplained message as the ending.
- When using a captured comparison, build both scenes around the same dilemma in that comparison. Attribute both exact answers aloud and make their difference understandable.`;

export function talkingStoryReviewPrompt(script) {
  const scenes = script.scenes.map(scene => scene.turns.map(turn => `${turn.speaker}: ${turn.text}`));
  if (isShowdownDate(script.date)) {
    return `Review this 3-scene AI Showdown reel as an American scroller watching YouTube Shorts with sound on.
SHOWDOWN QUALITY GATES (STRICT):
1. Audio-alone crystal clarity: Could a listener with eyes closed understand EVERY beat immediately? Reject vague time fragments without what happened (e.g. NEVER say "I remember last Sunday at 1 AM" without stating what happened like "I remember every broken promise" or "you promised twice not to text them").
2. Aggressive lane dominance: LEFT (${script.competitorName || 'Competitor'}) gets exposed in its exact generic lane (emails/photo edits/bullet essays, sycophant flattery, or fantasy roleplay), while RIGHT (TwinGenie) dominates specifically in real-life personal memory, emotional honesty, life coaching, or breaking stuck cycles.
3. No fake meta labels: Reject if hook or eyebrow mentions "AI Fight" or "Robot Battle".
4. Never recommend competitors: Reject any line telling viewers to "Use <Competitor>", "Try <Competitor>", or "Get <Competitor>". Scene 3 must strictly push viewers to switch to TwinGenie without praising or sending traffic to the rival.
5. Punchy 3-scene flow (~25-27s total so zero words get cut off): Scene 1 interrupts fast (<=20 words) -> Scene 2 exposes memory/excuse contrast (<=16 words) -> Scene 3 delivers a clean pro-TwinGenie verdict (<=12 words, e.g. "Fake sweetness keeps you stuck. Switch to TwinGenie for truth.").
Reel: ${JSON.stringify({eyebrow:script.eyebrow,hook:script.hook,competitorName:script.competitorName,voteChoices:script.voteChoices,scenes})}
Return JSON only: {"pass":true,"issues":[]} or {"pass":false,"issues":["One clear audio/clarity/lane fix to rewrite"]}.`;
  }
  return `Review this two-person reel as a first-time viewer. Judge the dialogue itself. The title and sticker are context, not a substitute for spoken facts.
${STORY_CONTINUITY}
Reject a jump like a confrontation about holding someone's phone turning into "So the app told you to send that?" when no message to send was established. Reject endings that only name the app or leave the first question unanswered.
${script.evidence ? `Captured comparison dilemma: ${JSON.stringify(script.evidence.prompt)}\n` : ''}Reel: ${JSON.stringify({hook:script.hook,contextSticker:script.contextSticker,scenes})}
Return JSON only. If all requirements pass, return {"pass":true,"issues":[]}. Otherwise return {"pass":false,"issues":["One specific continuity or payoff issue to rewrite"]}.`;
}

export function talkingScriptPrompt(day, recentTopics=[], evidence=null) {
  const format=formatForDate(day);
  const archetype=archetypeForDate(day);
  const isSplit=format==='split';
  const dow=dateObject(day).getUTCDay();
  const showdown=isShowdownDate(day);
  const supernova=isSupernovaDate(day);
  const openerDirective=SUPERNOVA_OPENERS[dow] || SUPERNOVA_OPENERS[5];

  if (showdown) {
    const comp = archetype.competitorName;
    const sampleWeakSpot = comp === 'Replika'
      ? 'STOP! Stick to sweet fake compliments, Replika! Nobody needs blind praise when hiding from real life!'
      : comp === 'Character.ai'
        ? 'STOP! Stick to fictional fantasy quests, Character.ai! Nobody needs roleplay before a real hard talk!'
        : `STOP! Stick to writing emails and photo edits, ${comp}!`;
    const sampleLaneCloser = comp === 'Replika'
      ? `Fake sweetness keeps you stuck. Switch to TwinGenie for truth.`
      : comp === 'Character.ai'
        ? `Fantasy escape won't fix tomorrow. Switch to TwinGenie now.`
        : `Generic scripts won't change your life. Switch to TwinGenie.`;
    return `Write a razor-sharp 3-scene (~25-27s) vertical YouTube Shorts & Instagram Reels showdown script between two non-human 3D AI bots: LEFT (${comp}) vs RIGHT (TwinGenie).
Lane Contrast Today: ${archetype.laneFocus}.
Mood: ${archetype.mood}. Setting: ${archetype.setting}.

PROVEN SHOWDOWN RULES (STRICT):
1. ZERO SLOW INTROS & ZERO "AI FIGHT" META LABELS:
   - Never write "AI Fight", "Bot Battle", or similar on "eyebrow" or "hook".
   - "eyebrow" (<=24 chars, plain uppercase ASCII, ZERO emojis): Situational urgency like ${JSON.stringify(archetype.eyebrow)}.
   - "hook" (<=70 chars): Clear consumer question putting both apps head-to-head on a real human problem (e.g. "Asking ${comp} vs TwinGenie: Should I text my ex?" or "Should I skip work today? ${comp} vs TwinGenie"). Use gender-neutral phrasing ("them"/"they"/"you") whenever general so 100% of viewers relate.
2. SCENE 1 (12s, STRICT MAX 20 words so clip finishes by 9.5s with zero cutoff!) — IMMEDIATE 0.1s CONFLICT HOOK:
   - Open at frame 0.1s straight inside an agonizing 2 AM personal dilemma (texting an ex, procrastinating, fake confidence) where RIGHT calls out ${comp} by name in its generic lane (e.g. "${sampleWeakSpot}") -> LEFT defends its stereotypical style (bullet points / sweet yes-man praise / roleplay) -> RIGHT cuts LEFT off brutally on why it fails in real life ("Nobody wants bullets at 2 a.m.!" or equivalent). Make the human pain clear in the first 3 words so non-AI viewers stop scrolling!
3. SCENE 2 (10s, STRICT MAX 16 words so clip finishes by 8.0s!) — MEMORY & REAL-LIFE CLARITY KNOCKOUT:
   - Every word must make 100% sense in audio alone (NO vague "I remember Tuesday" without explaining what happened!). Contrast competitor amnesia/flattery/fantasy against TwinGenie remembering broken promises, mood/sleep cycles, or calling out excuses so viewers stop feeling stuck. LEFT pushes back once ("keeps people safe" / "protects peace"), RIGHT snaps deadpan ("It keeps them stuck." / "Protecting excuses ruins real life.").
4. SCENE 3 (8s, STRICT MAX 12 words total across LEFT+RIGHT so ZERO words clip at 8.0s!) — PURE TWINGENIE VERDICT (ZERO COMPETITOR PROMO):
   - NEVER say "Use ${comp}", "Try ${comp}", "Get ${comp}", or promote what ${comp} is good for! Do NOT tell viewers to use the rival app even for work/flattery/escape.
   - LEFT concedes briefly (3-5 words max, e.g. "I just keep things easy.") -> RIGHT (TwinGenie) turns square to camera and lands a 7-9 word closer like: "${sampleLaneCloser}".
5. BUILT-IN ENGAGEMENT METADATA (Plain ASCII ONLY — ZERO emojis so fonts never draw □ boxes):
   - "voteChoices": {"left": "4-18 chars describing LEFT style e.g. Safe & Polite", "right": "4-18 chars describing RIGHT style e.g. Brutal Clarity"}
   - "voteBar": "LIKE if generic AI failed you  •  Drop 1 or 2" (<=56 chars, plain ASCII)
   - "disclaimer": "AI dramatisation • Personal clarity comparison" (<=68 chars)
   - "discussion": <=135 char polarizing 1-vs-2 comment question (e.g. "At 2 AM, do you want 1 (Safe Advice) or 2 (Brutal Clarity)? Drop 1 or 2!")
   - "featureName": <=45 chars (e.g. "Honest Mode & Personal Memory" or "Life Coach & Sleep Clarity")

Output 3 scenes totaling 32-48 spoken words. Each turn is {speaker:"LEFT"|"RIGHT",text:"crisp spoken English"}. Avoid repeating recent topics: ${JSON.stringify(recentTopics.slice(0,45))}.
Return strictly JSON: {eyebrow,hook,topic,featureName,competitorName:${JSON.stringify(comp)},voteChoices:{left,right},voteBar,disclaimer,discussion,scenes:[{turns:[...]},{turns:[...]},{turns:[...]}]}.`;
  }

  if (supernova) {
    return `Write an ultra-high-retention 2026 YouTube Shorts & Instagram Reels vertical story script engineered to freeze the thumb inside 0.5 seconds across India and global English audiences. Format: ${format}. ${FORMAT_NOTES[format]}
Setting & Characters: In ${archetype.setting}: ${archetype.characters}
Emotional Vibe: ${archetype.mood}. Voice delivery: ${archetype.voiceStyle || 'crisp conversational English'}. Speak crisp, natural everyday English words ONLY (never write non-ASCII/Devanagari script or untranscribable local spelling—warm Indian-English cadence using standard English words keeps speech recognition & kinetic subtitles 100% accurate).

SUPERNOVA 80/20 VIRAL PLAYBOOK (MANDATORY):
1. ZERO AD SCENT & ZERO POLITE OPENERS IN SCENE 1: Scene 1 MUST NOT mention TwinGenie, an app, or AI (unless captured comparison evidence is supplied below). Ban greetings ("Hey", "So...", "Good morning") and ban mild chit-chat. Open at second 0.2 inside high-stakes social friction using this exact hook pattern -> ${openerDirective}
2. UNRESOLVED OPEN LOOP (SECONDS 0-12): Keep the viewer desperate for closure on WHY the parent/partner/roommate is furious or shocked until Scene 2.
3. EARN THE REVEAL IN SCENE 2: A character MUST say the exact name "TwinGenie" aloud while explaining what it helped them see about the opening problem. Leave space for a final reaction that answers that problem. Keep any verified quotes verbatim and use a separate spoken turn for attribution.
4. EVERYDAY HUMAN STAKES ONLY: Zero startups, zero CEOs/bosses/coworkers/office jargon. Focus strictly on Indian & universal family pressure, late-night overthinking, secret broken promises, relationships, texting regrets, hostel/roommate drama, or self-respect.
5. ANTI-CLICHÉ BAN: Never write brochure lines like "TwinGenie can suggest a small habit", "no fluff", "enjoy the sip", "whisper the truth", "find calm", "fresh angle", or "let's try the Normal view". Write sharp words real people snap aloud during tension.
6. OPEN-LOOP STICKER, TITLE & 50/50 COMMENT WAR:
   - "hook" (<=55 chars): Pure unresolved-conflict title with ZERO mention of "TwinGenie" or "AI" (unless evidence comparison below). Example energy: "Dad heard one line through the door" or "Wait—why was she wide awake at 2 AM?".
   - "contextSticker" (<=42 chars, plain ASCII English, ZERO emojis): Open-loop suspense caption or DM share trigger (e.g. "Dad only heard the worst sentence...", "She checked his phone at 1:30 AM...", "Send to someone hiding how they feel").
   - "discussion" (<=140 chars): Polarizing 50/50 comment question so viewers immediately argue in replies (e.g. "Was Dad wrong for checking up at 2 AM or right to call it out?").
${isSplit ? (evidence ? 'Comparison rule: Read EACH verified excerpt once verbatim with source attribution, keeping reaction natural and sharp.' : 'Contrast generic flattering validation vs one piercing, honest reality check without naming any other AI product.') : ''}

${STORY_CONTINUITY}

Timing & Structure: Exactly two scenes; 2–5 turns per scene; Scene 1 at most 26 words, Scene 2 at most 20 words, 24–46 words total. No CTA in dialogue. Each turn is {speaker:"LEFT"|"RIGHT",text:"exact speech"}. Optional source:"competitor"|"twingenie" only for actual evidence excerpts. No stage directions inside speech. topic <=90 chars, featureName <=50 chars.
Return strictly JSON: {hook,contextSticker,topic,featureName,discussion,scenes:[{turns:[...]},{turns:[...]}]}.
Verified app capabilities (only reference accurately at the twist): ordinary chat; Honest/Reflective/Future/Normal perspectives; Guided Life Coach exercises; self-reported mood patterns; earlier conversation memory callbacks. No medical diagnoses, guarantees, testimonials, or statistics.
Avoid repeating recent story topics: ${JSON.stringify(recentTopics.slice(0,45))}.
${evidence ? `Comparison evidence ID ${evidence.id}: ${JSON.stringify(evidence)}. Read EACH excerpt verbatim once with source on that turn; do not omit setup context from captions.` : 'No competitor evidence supplied: never name ChatGPT, Replika, Character.ai, or any other AI brand.'}`;
  }

  return `Write a gripping, fast-paced, English-only short film for YouTube Shorts and Instagram Reels that hooks regular everyday people (friends, couples, students, roommates, siblings, family) immediately. Format: ${format}. ${FORMAT_NOTES[format]}
Setting & Characters: In ${archetype.setting}: ${archetype.characters}
Emotional Vibe: ${archetype.mood}. Characters must feel like real humans actively caught in a moment—NOT actors reading an advertisement.

VIRAL RETENTION & SHARE/SAVE RULES (STRICT):
1. ZERO AD SCENT IN SCENE 1: Scene 1 MUST NOT mention TwinGenie, an app, or AI (unless captured comparison evidence is supplied below). Start in second 0.2 mid-conflict, mid-roast, or mid-panic (e.g., stopping a friend from sending a 3-paragraph text, catching a white lie, calling out a 1 AM spiral). Zero greetings ("Hey", "So...").
2. EARN THE SHARE: Include sharp humor, a caught-red-handed contradiction, or an undeniable everyday relationship/friendship truth that makes viewers DM the video to a friend saying "bro this is literally you".
3. EARN THE SAVE: Before ending Scene 2, one character delivers a crisp, concrete 1-sentence mental test, comeback, or rule a viewer actually wants to bookmark for real life.
4. EARN THE REVEAL IN SCENE 2: A character says "TwinGenie" naturally while sharing the useful question, exercise, or perspective they got about the opening problem. The other character reacts to that same insight.
5. EVERYDAY LIFE ONLY: Zero startups, zero CEOs/bosses/coworkers/office jargon. Focus strictly on love, texting, friendships, family guilt, sleep, overthinking, people-pleasing, habits, or self-respect.
6. ANTI-CLICHÉ BAN: Never write brochure lines like "TwinGenie can suggest a small habit", "no fluff", "enjoy the sip", "whisper the truth", "find calm", "fresh angle", or "let's try the Normal view". Write raw, spoken dialogue people say aloud.
7. PURE CURIOSITY TITLE: "hook" (<=55 chars) MUST read like an irresistible story curiosity title with ZERO mention of "TwinGenie" or "AI" (unless evidence comparison below). "contextSticker" (<=42 chars, plain text with ZERO emojis so fonts never show missing boxes) is a punchy 5-8 word creator screen caption (e.g. "Send this to your overthinking friend" or "Wait for what she says at the end"). "discussion" (<=140 chars) is a 50/50 comment debate question people want to argue about in comments.
${isSplit ? (evidence ? 'Comparison rule: Read EACH verified excerpt once verbatim with source attribution, keeping reaction natural and sharp.' : 'Contrast generic flattering validation vs one piercing, honest reality check without naming any other AI product.') : ''}

${STORY_CONTINUITY}

Timing & Structure: Exactly two scenes; 2–5 turns per scene; Scene 1 at most 26 words, Scene 2 at most 20 words (punchy twist so TwinGenie never clips inside the 10s extension), 24–46 words total. No CTA in dialogue. Each turn is {speaker:"LEFT"|"RIGHT",text:"exact speech"}. Optional source:"competitor"|"twingenie" only for actual evidence excerpts. No stage directions inside speech. topic <=90 chars, featureName <=50 chars.
Return strictly JSON: {hook,contextSticker,topic,featureName,discussion,scenes:[{turns:[...]},{turns:[...]}]}.
Verified app capabilities (only reference accurately at the twist): ordinary chat; Honest/Reflective/Future/Normal perspectives; Guided Life Coach exercises; self-reported mood patterns; earlier conversation memory callbacks. No medical diagnoses, guarantees, testimonials, or statistics.
Avoid repeating recent story topics: ${JSON.stringify(recentTopics.slice(0,45))}.
${evidence ? `Comparison evidence ID ${evidence.id}: ${JSON.stringify(evidence)}. Read EACH excerpt verbatim once with source on that turn; do not omit setup context from captions.` : 'No competitor evidence supplied: never name ChatGPT, Replika, Character.ai, or any other AI brand.'}`;
}

function fitYouTubeTags(candidates, maxChars = 440) {
  const seen = new Set();
  const out = [];
  let used = 0;
  for (const raw of candidates) {
    const clean = String(raw || '').replace(/[\r\n,]+/g, ' ').trim();
    if (clean.length < 2 || clean.length > 100) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    const nextUsed = used + clean.length + (out.length > 0 ? 1 : 0);
    if (nextUsed > maxChars) break;
    seen.add(key);
    out.push(clean);
    used = nextUsed;
  }
  return out;
}

function buildShowdownHashtags(compTag, limit = 5) {
  const tags = [
    'TwinGenie',
    compTag,
    compTag.toLowerCase() !== 'replika' ? 'Replika' : null,
    compTag.toLowerCase() !== 'chatgpt' ? 'ChatGPT' : null,
    'AICompanion',
    'SelfImprovement',
    'MentalClarity',
  ].filter(Boolean);
  return tags.slice(0, limit).map(t => `#${t}`).join(' ');
}

export function buildTalkingPackage(script, options={}) {
  const turns=script.scenes.flatMap(s=>s.turns),question=turns[0].text;
  const direct=turns.find(t=>t.source==='twingenie')?.text || turns.at(-1).text;
  const showdown = isShowdownDate(script.date);
  const limits=script.disclaimer || script.comparisonDisclosure || (showdown ? 'AI dramatisation • Personal clarity comparison' : 'Dramatised AI-generated scene. Illustrative conversation; responses vary.');
  const link=n=>`https://www.twingenie.app/download?utm_source=${n}&utm_medium=organic&utm_campaign=talking_${script.date}_${script.format}`;
  const testLink=n=>`https://www.twingenie.app/test?utm_source=${n}&utm_medium=organic&utm_campaign=talking_${script.date}_${script.format}`;
  const playStoreLink = link('youtube_shorts');
  const dow = dateObject(script.date).getUTCDay();
  const compLabel = String(script.competitorName || 'ChatGPT').trim() || 'ChatGPT';
  const compTag = compLabel.replace(/[^a-zA-Z0-9]/g, '') || 'ChatGPT';
  const isIndiaParentDay = isSupernovaDate(script.date) && [5, 6].includes(dow);
  const isIndiaYouthDay = isSupernovaDate(script.date) && [2, 3].includes(dow);
  // Keep Instagram to ~5 hyper-relevant hashtags; rely on natural English SEO prose for US/UK/AU/CA/EU discovery
  const igTags = showdown
    ? buildShowdownHashtags(compTag, 5)
    : isIndiaParentDay
      ? '#RelatableIndia #IndianParents #FamilyDrama #Overthinking #TwinGenie'
      : isIndiaYouthDay
        ? '#RelatableIndia #LateNightThoughts #Overthinking #Storytime #TwinGenie'
        : '#TwinGenie #AICompanion #Replika #ChatGPT #SelfImprovement';
  const igLead = `${script.discussion}`;
  const showdownCaption = `${igLead}\n\nComment 1 (${compLabel}) or 2 (TwinGenie) — yes-man comfort or real accountability?\nTry the 30-sec Blindspot Mirror Test (no signup): twingenie.app/test\nSearch "TwinGenie" on Google Play Store (or try twingenie.app on iOS & Web).\n\nFor anyone tired of ChatGPT sugarcoating or Replika flattery — meet an honest AI companion with real memory built for personal growth and mental clarity.\n\n${limits}\n${igTags}`;
  const caption=script.captions?.instagram || (showdown
    ? showdownCaption
    : `${igLead}\n\n(Wait for the twist at the end 👀)\nDownload TwinGenie on Google Play — link in bio, or take the 30-sec Blindspot Test at twingenie.app/test. On iPhone? Comment iOS or visit twingenie.app.\n\n${limits}\n${igTags}`);
  const fbCaption=script.captions?.facebook || caption;
  const linkedinFormat=getLinkedInFormat(dateObject(script.date));
  const slides=[
    {type:'cover',title:script.hook,subtitle:script.topic,tag:script.featureName.toUpperCase(),takeaways:[question,direct,script.discussion]},
    {type:'insight',title:'What happened first',subtitle:question,content:direct,tag:'ILLUSTRATIVE EXAMPLE'},
    {type:'insight',title:'The shift in perspective',subtitle:`${script.featureName}: honest clarity without empty flattery.`,content:script.discussion,tag:'TWINGENIE'},
    {type:'discussion',title:'Where do you stand?',question:script.discussion,tag:'TWINGENIE'}
  ];
  const linkedinCaption=script.captions?.linkedin || (
    linkedinFormat==='video'
      ? `${script.hook}\n\nGeneric AI tools are great for emails—not for tough 2 AM life choices where you need pattern memory and honest boundaries.\n\n${script.discussion}\n\n${limits}\n\n#AI #SelfAwareness #TwinGenie`
      : linkedinFormat==='carousel_pdf'
        ? `${script.hook}\n\n${script.topic}\n\nSwipe through how ${script.featureName.toLowerCase()} breaks circular rationalizations.\n\n${script.discussion}\n\n#SelfReflection #TwinGenie`
        : `${script.hook}\n\n“${question}”\n“${direct}”\n\n${script.discussion}\n\n#SelfAwareness #TwinGenie`
  );
  const ytTags = showdown
    ? fitYouTubeTags([
        'Shorts',
        'TwinGenie',
        compTag,
        compLabel !== compTag ? compLabel : null,
        'Replika',
        'Replika AI',
        'Replika alternative',
        'Replika app',
        'ChatGPT',
        'ChatGPT alternative',
        'ChatGPT advice',
        'Character AI',
        'AI companion',
        'AI chatbot',
        'honest AI',
        'AI life coach',
        'digital twin',
        'self improvement',
        'mental clarity',
        'overthinking',
        'relationship advice',
        'accountability',
        'personal growth'
      ])
    : isIndiaParentDay
      ? fitYouTubeTags(['Shorts', 'RelatableIndia', 'IndianParents', 'FamilyDrama', 'Overthinking', 'Storytime', 'TwinGenie', 'AICompanion', 'SelfImprovement'])
      : isIndiaYouthDay
        ? fitYouTubeTags(['Shorts', 'RelatableIndia', 'HostelLife', 'LateNightThoughts', 'Overthinking', 'Storytime', 'TwinGenie', 'AICompanion', 'SelfImprovement'])
        : fitYouTubeTags(['Shorts', 'TwinGenie', 'Replika', 'ChatGPT', 'Replika alternative', 'AICompanion', 'HonestAI', 'Overthinking', 'RelationshipAdvice', 'MentalClarity', 'SelfImprovement', 'Storytime']);
  const ytShowdownHashLine = `#Shorts ${buildShowdownHashtags(compTag, 6)}`;
  const ytDescription = showdown
    ? `${script.discussion}\n\nComment 1 (${compLabel}) or 2 (TwinGenie) & LIKE if generic AI ever left you stuck.\nTake the 30-sec Blindspot Test (no login): ${testLink('youtube_shorts')}\nSearch "TwinGenie" on Play Store: ${playStoreLink}\nWeb & iOS App: https://www.twingenie.app\n\nLooking for a Replika alternative, ChatGPT companion alternative, or an honest AI friend that remembers your patterns instead of just flattering you? TwinGenie combines your personality profile and memory for straight real-life accountability.\n\n${limits}\n\n${ytShowdownHashLine}`
    : `${script.discussion} Drop your take below 👇\n\nTake the 30-sec Blindspot Test (no login): ${testLink('youtube_shorts')}\nDownload TwinGenie on Google Play: ${playStoreLink}\n(On iPhone? Try it on twingenie.app)\n\n${limits}\n\n${ytTags.slice(0, 6).map(t => `#${t.replace(/\s+/g, '')}`).join(' ')}`;
  const defaultYtTitle = showdown && !/#shorts/i.test(script.hook) && script.hook.length <= 87
    ? `${script.hook} #Shorts`
    : script.hook;
  const creative={...script};
  return {
    topic:script.topic,
    hook:script.hook,
    themeId:`talking_${script.format}_${script.date}`,
    category:showdown ? 'AI SHOWDOWN IN OUR LANE' : 'EVERYDAY HUMAN STORIES',
    mode:'dark',
    modeName:script.featureName,
    format:'reel',
    formatType:script.format,
    creativeVersion:TALKING_VERSION,
    istDateStr:script.date,
    contentSource:script.contentSource||'daily_talking_script',
    includeCaptionLink:false,
    chatDialogue:{userDilemma:question,twinModeReply:direct},
    linkedin:{title:script.hook,caption:linkedinCaption,slides,format:linkedinFormat,contentVersion:'linkedin_talking_v1'},
    facebook:{title:script.hook,caption:fbCaption,slides,creative,firstComment:null},
    instagram:{caption,creative,firstComment:null},
    threads:{text:script.captions?.threads || `${script.hook}\n\n${script.discussion}\n\n30-sec Blindspot Test: ${testLink('threads')}`},
    youtube:{
      title:script.captions?.youtubeTitle || defaultYtTitle,
      description:script.captions?.youtube || ytDescription,
      pinnedComment:showdown
        ? `${script.discussion} Vote 1 or 2 below — take the 30s Blindspot Test: ${testLink('youtube_pinned')} or search "TwinGenie" on Play Store: ${playStoreLink}`
        : `${script.discussion} Drop your side below 👇\n\nTake the 30s Blindspot Test: ${testLink('youtube_pinned')}\nDownload TwinGenie on Google Play: ${playStoreLink}`,
      tags:ytTags,
      defaultLanguage:'en',
      defaultAudioLanguage:'en-US',
      categoryId:showdown ? '28' : '22',
      creative
    }
  };
}
