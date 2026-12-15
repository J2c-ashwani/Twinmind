import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {formatForDate,archetypeForDate,ARCHETYPES,SUPERNOVA_ARCHETYPES,SUPERNOVA_START_DATE,AI_SHOWDOWN_START_DATE,SHOWDOWN_ARCHETYPES,isShowdownDate,validateTalkingScript,talkingScriptPrompt,buildTalkingPackage} from '../src/services/growth/talkingReelCreativeService.js';
import {validateTranscript,makeSceneRequest,TalkingReelService} from '../src/services/growth/talkingReelService.js';
import {normalizeYouTubeTags} from '../src/services/growth/adapters/youtubeAdapter.js';

const legacyScript={version:'talking_reels_v1',date:'2026-11-16',format:'story',hook:'A message can wait ten minutes',topic:'Overthinking a reply',featureName:'Everyday chat',discussion:'What story would you check before replying?',scenes:[
  {turns:[{speaker:'LEFT',text:'I was going to send that message tonight because the silence made me guess what my friend meant.'},{speaker:'RIGHT',text:'TwinGenie can help you slow down and look at another perspective before deciding what to do.'}]},
  {turns:[{speaker:'LEFT',text:'That is better than rereading the same short reply all evening.'},{speaker:'RIGHT',text:'What would you ask yourself before you hit send?'}]}
]};

const viralStoryScript={
  version:'talking_reels_v1',
  date:'2026-11-26',
  format:'genz',
  hook:'Wait—why did you leave her on read?',
  contextSticker:'Send to your friend who overthinks 😭',
  topic:'Catching a contradiction before texting back',
  featureName:'Honest perspective',
  discussion:'Would you reply immediately or wait till morning?',
  scenes:[
    {turns:[
      {speaker:'LEFT',text:'You swore yesterday you did not care if she texted back, yet you opened it four times.'},
      {speaker:'RIGHT',text:'I was checking for typos, not waiting by the phone.'}
    ]},
    {turns:[
      {speaker:'LEFT',text:'Wait, since when are you wise about texting back?'},
      {speaker:'RIGHT',text:'TwinGenie roasted me first. Put the phone down.'}
    ]}
  ]
};

test('weekly reel calendar starts with the locked Sunday head-to-head, then rotates formats',()=>{
  assert.equal(formatForDate('2026-11-15'),'split');
  assert.equal(formatForDate('2026-11-16'),'story');
  assert.equal(formatForDate('2026-11-17'),'archetype');
  assert.equal(formatForDate('2026-11-22'),'split');
});

test('archetype rotation assigns 7 unique everyday casts and settings with zero office/cafe lock-in',()=>{
  const files = Object.values(ARCHETYPES).map(a=>a.referenceFile);
  assert.equal(new Set(files).size, 7);
  for (const file of files) {
    assert.ok(fs.existsSync(path.join(process.cwd(), 'src/services/growth/assets/talking', file)), `Missing asset ${file}`);
  }
  assert.equal(archetypeForDate('2026-11-15').referenceFile, 'ref_park_afternoon.jpg');
  assert.equal(archetypeForDate('2026-11-16').referenceFile, 'ref_gym_friends.jpg');
  assert.equal(archetypeForDate('2026-11-17').referenceFile, 'ref_midnight_kitchen.jpg');
  assert.equal(archetypeForDate('2026-11-18').referenceFile, 'ref_parked_car_night.jpg');
  assert.equal(archetypeForDate('2026-11-19').referenceFile, 'ref_supermarket_aisle.jpg');
  assert.equal(archetypeForDate('2026-11-20').referenceFile, 'ref_living_floor_laundry.jpg');
  assert.equal(archetypeForDate('2026-11-21').referenceFile, 'ref_hallway_getting_ready.jpg');
});

test('makeSceneRequest builds pure image-free text-to-video for scene 1 and previous_interaction_id extension for scene 2',()=>{
  const req1 = makeSceneRequest(legacyScript, 0);
  const req2 = makeSceneRequest(legacyScript, 1, { previousInteractionId: 'v1_scene1_abc' });
  const text1 = req1.input[0].content[0].text;
  const text2 = req2.input[0].content[0].text;
  assert.equal(req1.input[0].content.length, 1);
  assert.equal(req2.input[0].content.length, 1);
  assert.equal(req1.background, true);
  assert.equal(req2.background, true);
  assert.equal(req1.previous_interaction_id, undefined);
  assert.equal(req2.previous_interaction_id, 'v1_scene1_abc');
  assert.equal(req1.response_format[0].duration, '12s');
  assert.equal(req2.response_format[0].duration, '10s');
  assert.equal(req1.generation_config.video_config, undefined);
  assert.match(text1, /slate-blue athletic t-shirt/i);
  assert.match(text1, /neighborhood gym/i);
  assert.match(text2, /Extend the previous video seamlessly/i);
});

test('script validator enforces viralGate rules on new generations while remaining backwards compatible',()=>{
  assert.equal(validateTalkingScript(legacyScript,{date:legacyScript.date}),legacyScript);
  assert.equal(validateTalkingScript(viralStoryScript,{date:viralStoryScript.date,viralGate:true}),viralStoryScript);

  const competitor={...legacyScript,format:'split',hook:'ChatGPT versus TwinGenie',scenes:legacyScript.scenes};
  assert.throws(()=>validateTalkingScript(competitor,{date:legacyScript.date}),/captured evidence/);

  assert.throws(()=>validateTalkingScript(legacyScript,{date:legacyScript.date,viralGate:true}),/Scene 1 must stay 100% human story/);
  assert.throws(()=>validateTalkingScript({...viralStoryScript,hook:'TwinGenie helps you stop overthinking'},{date:viralStoryScript.date,viralGate:true}),/Curiosity hook must not reveal/);
  assert.throws(()=>validateTalkingScript({...viralStoryScript,topic:'Startup founder promotion panic'},{date:viralStoryScript.date,viralGate:true}),/everyday human life/);
});

test('talkingScriptPrompt primes everyday human conflicts instead of startups or coworkers',()=>{
  const prompt = talkingScriptPrompt('2026-11-26');
  assert.doesNotMatch(prompt, /not just founders or workers/i);
  assert.match(prompt, /ZERO AD SCENT IN SCENE 1/);
  assert.match(prompt, /EARN THE SAVE/);
});

test('word timestamp transcript must match the exact intended spoken line',()=>{
  const one={scenes:[{turns:[{speaker:'LEFT',text:'I was going to send the message tonight.'}]}]};
  const transcript={words:['I','was','going','to','send','the','message','tonight'].map((word,i)=>({word,start:i*.2,end:i*.2+.1}))};
  assert.equal(validateTranscript(one,0,transcript),true);
  assert.throws(()=>validateTranscript(one,0,{words:[...transcript.words.slice(0,7),{word:'tomorrow'}]}),/differs/);
});

test('daily package carries curiosity YouTube title, category 22, Android CTA, and iOS comment prompt',()=>{
  const pkg=buildTalkingPackage(viralStoryScript);
  assert.equal(pkg.creativeVersion,'talking_reels_v1');
  assert.equal(pkg.youtube.title,'Wait—why did you leave her on read?');
  assert.equal(pkg.youtube.categoryId,'22');
  assert.match(pkg.instagram.caption,/Download TwinGenie on Google Play/);
  assert.match(pkg.instagram.caption,/Comment iOS/);
  assert.match(pkg.youtube.description,/Download TwinGenie on Google Play/i);
  assert.match(pkg.youtube.pinnedComment,/Download TwinGenie on Google Play/i);
});

test('script validator caps Scene 2 at 20 words under viralGate so 10s extension never clips TwinGenie',()=>{
  const bloated={
    ...viralStoryScript,
    scenes:[
      viralStoryScript.scenes[0],
      {turns:[
        {speaker:'LEFT',text:'One two three four five six seven eight nine ten eleven twelve.'},
        {speaker:'RIGHT',text:'TwinGenie thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty twenty-one.'}
      ]}
    ]
  };
  assert.throws(()=>validateTalkingScript(bloated,{date:viralStoryScript.date,viralGate:true}),/Scene 2 exceeds 10s extension/);
});

test('Supernova rewrites the November 30 phone scene before saving a script', async () => {
  const day = '2026-11-30';
  const brokenScript = {
    ...viralStoryScript,
    hook: 'Caught at 1:30 AM with my phone hidden',
    topic: 'Late-night phone suspicion',
    discussion: 'Would you check the phone or ask first?',
    scenes: [
      {turns:[
        {speaker:'LEFT',text:'What are you doing with my phone at 1:30?'},
        {speaker:'RIGHT',text:"I wasn't texting anyone."},
      ]},
      {turns:[
        {speaker:'LEFT',text:'I asked TwinGenie for an honest reply.'},
        {speaker:'RIGHT',text:'So the app told you to send that?'},
      ]},
    ],
  };
  const repairedScript = {
    ...brokenScript,
    hook: 'Why did you pick up my phone?',
    scenes: [
      {turns:[
        {speaker:'LEFT',text:'You picked up my phone last night. Why?'},
        {speaker:'RIGHT',text:'It buzzed at one-thirty. I thought you were hiding something.'},
      ]},
      {turns:[
        {speaker:'RIGHT',text:"TwinGenie asked what I knew for sure. Your phone buzzed. That's it."},
        {speaker:'LEFT',text:'Next time, just ask me.'},
      ]},
    ],
  };
  const files = new Map();
  const jobStore = {
    async init(){},
    async read(key){return files.get(key) || null;},
    async create(key,value){
      if(files.has(key))return false;
      files.set(key,value);
      return true;
    },
    async recentTopics(){return [];},
  };
  const prompts = [];
  const reviews = [];
  const service = new TalkingReelService({
    jobStore,
    requestJson: async (prompt) => {
      if (prompt.startsWith('Review this two-person reel')) {
        assert.equal(files.has(`jobs/${day}/script.json`), false);
        reviews.push(prompt);
        if (prompt.includes('RIGHT: So the app told you to send that?')) {
          return {pass:false,issues:['The ending refers to a message that the opening never establishes.']};
        }
        return {pass:true,issues:[]};
      }
      prompts.push(prompt);
      if (prompts.length === 3) return repairedScript;
      if (prompts.length === 2) return brokenScript;
      const missingBrand = structuredClone(brokenScript);
      missingBrand.scenes[1].turns[0].text = 'I asked someone for an honest reply.';
      return missingBrand;
    },
  });

  const approved = await service.script(day);
  assert.match(prompts[0], /exact name "TwinGenie" aloud/);
  assert.match(prompts[1], /TwinGenie must have a spoken role/);
  assert.match(prompts[2], /message that the opening never establishes/);
  assert.match(reviews[0], /LEFT: What are you doing with my phone/);
  assert.match(reviews[1], /LEFT: Next time, just ask me/);
  assert.equal(approved.date, day);
  assert.deepEqual(approved.scenes, repairedScript.scenes);
  assert.deepEqual(await service.script(day), approved);
  assert.equal(prompts.length, 3);
  assert.equal(reviews.length, 2);
});

test('attaching evidence alone cannot mark a new reel as a comparison', () => {
  const [evidence] = JSON.parse(fs.readFileSync(new URL('../src/services/growth/assets/talking/evidence.json', import.meta.url), 'utf8'));
  const comparison = {
    ...viralStoryScript,
    date:'2026-11-29',
    format:'split',
    hook:'Should I text my ex tonight?',
    evidenceId:evidence.id,
    scenes:[
      {turns:[
        {speaker:'LEFT',text:'Should I text my ex tonight? I miss them.'},
        {speaker:'RIGHT',text:'ChatGPT said this.'},
        {speaker:'RIGHT',text:evidence.competitor.excerpt,source:'competitor'},
      ]},
      {turns:[
        {speaker:'LEFT',text:'TwinGenie said this.'},
        {speaker:'LEFT',text:evidence.twingenie.excerpt,source:'twingenie'},
      ]},
    ],
  };
  const options = {date:comparison.date,evidence,viralGate:true};
  assert.throws(
    () => validateTalkingScript({...comparison,scenes:viralStoryScript.scenes},options),
    /Both exact response excerpts required/
  );
  assert.equal(validateTalkingScript(comparison,options),comparison);
  const unnamed = structuredClone(comparison);
  unnamed.scenes[0].turns[1].text = 'One app said this.';
  assert.throws(() => validateTalkingScript(unnamed,options), /Name the compared product aloud/);
});

test('TalkingReelService polls async background Vertex interactions and slices combined Scene 2 extension',async()=>{
  const docs=new Map();
  const blobs=new Map();
  const day='2026-11-26';
  const memStore={
    async init(){},
    async read(k){return docs.has(k)?structuredClone(docs.get(k)):null;},
    async create(k,v){if(docs.has(k))return false;docs.set(k,structuredClone(v));return true;},
    async write(k,v){docs.set(k,structuredClone(v));},
    async list(prefix){return [...docs.entries()].filter(([k])=>k.startsWith(prefix)).map(([,v])=>v);},
    async recentTopics(){return [];},
    async putBytes(b,k,buf){blobs.set(`${b}/${k}`,Buffer.from(buf));return `https://cdn.example.com/${b}/${k}`;},
    async bytes(b,k){return Buffer.from(blobs.get(`${b}/${k}`));},
    async cleanup(){}
  };
  await memStore.create(`jobs/${day}/script.json`,{...viralStoryScript,date:day});
  const fakeClip=(label)=>Buffer.from(label.repeat(2000));
  const calls=[];
  let pollCount=0;
  const slicedTargets=[];
  const svc=new TalkingReelService({
    jobStore:memStore,
    pollIntervalMs:1,
    clock:()=>new Date(`${day}T06:00:00Z`),
    sceneRequest:async(payload,pollId)=>{
      calls.push({payload,pollId});
      if(payload){
        assert.equal(payload.background,true);
        const sceneNum=payload.labels.scene;
        return {id:`int_scene_${sceneNum}`,status:'in_progress',model:'models/gemini-omni-1.2-flash'};
      }
      pollCount+=1;
      return {
        id:pollId,
        status:'completed',
        steps:[{type:'model_output',content:[{type:'video',data:fakeClip(pollId).toString('base64')}]}]
      };
    },
    probeDuration:async(file)=>file.endsWith('scene-1.mp4')?12.0:22.0,
    sliceExtension:async(rawExt,outFile,offset)=>{
      slicedTargets.push({rawExt,outFile,offset});
      await fs.promises.writeFile(outFile,fakeClip('sliced_s2'));
    },
    transcribe:async(file)=>{
      const turns=file.endsWith('scene-1.mp4')?viralStoryScript.scenes[0].turns:viralStoryScript.scenes[1].turns;
      const ws=turns.flatMap(t=>t.text.split(/\s+/)).map((word,i)=>({word,start:i*0.3,end:i*0.3+0.25}));
      return {words:ws};
    },
    review:async()=>({pass:true,issues:[]}),
    render:async(spec)=>{
      await fs.promises.writeFile(spec.output,fakeClip('rendered_final'));
      return {videoPath:spec.output,durationSeconds:17.2,qa:{ok:true}};
    }
  });
  const ready=await svc.prepare(day);
  assert.equal(ready.creativeId,day);
  assert.equal(pollCount,2);
  assert.equal(calls.filter(c=>c.payload).length,2);
  assert.equal(calls.find(c=>c.payload?.labels?.scene==='2').payload.previous_interaction_id,'int_scene_1');
  assert.equal(slicedTargets.length,1);
  assert.equal(slicedTargets[0].offset,12.0);
});

test('Supernova 80/20 playbook activates strictly on 2026-11-27+ with Indian multi-generation casts and keeps 2026-11-26 intact',()=>{
  assert.equal(SUPERNOVA_START_DATE, '2026-11-27');
  // 2026-11-26 stays on legacy cast
  assert.equal(archetypeForDate('2026-11-26').id, 'genz_supermarket_debate');
  // 2026-11-27 (Friday) launches Father & Son Confrontation with warm natural Indian English
  const fri = archetypeForDate('2026-11-27');
  assert.equal(fri.id, 'supernova_dad_son_table');
  assert.match(fri.characters, /52-year-old Indian father/i);
  assert.equal(fri.voiceStyle, 'warm natural Indian English');

  // Saturday -> Mother & Daughter, Sunday -> Head-to-Head Split (~20%)
  const sat = archetypeForDate('2026-11-28');
  assert.equal(sat.id, 'supernova_mom_daughter_hallway');
  const sun = archetypeForDate('2026-11-29');
  assert.equal(formatForDate('2026-11-29'), 'split');
  assert.equal(sun.id, 'supernova_park_split_proof');

  // Verify makeSceneRequest injects warm Indian English + frame-0.1s tension instead of American English lock
  const dadScript = {...viralStoryScript, date: '2026-11-27', format: 'story'};
  const scene1 = makeSceneRequest(dadScript, 0);
  const scene2 = makeSceneRequest(dadScript, 1, { previousInteractionId: 'int_dad_1' });
  assert.match(scene1.input[0].content[0].text, /warm natural Indian English/);
  assert.doesNotMatch(scene1.input[0].content[0].text, /American English/);
  assert.match(scene1.input[0].content[0].text, /IMMEDIATE visual tension at frame 0\.1s/);
  assert.match(scene2.input[0].content[0].text, /warm natural Indian English/);

  // Verify prompt & packaging on 2026-11-27 include Supernova openers, Indian discovery tags, and non-robotic LinkedIn copy
  const prompt = talkingScriptPrompt('2026-11-27');
  assert.match(prompt, /SUPERNOVA 80\/20 VIRAL PLAYBOOK/);
  assert.match(prompt, /PARENT CONFRONTATION/);
  const pkg = buildTalkingPackage(dadScript);
  assert.ok(pkg.youtube.tags.includes('RelatableIndia'));
  assert.ok(pkg.youtube.tags.includes('IndianParents'));
  assert.doesNotMatch(pkg.linkedin.caption, /In this fictional scene, two friends/);
  assert.equal(Object.keys(SUPERNOVA_ARCHETYPES).length, 7);
});

const validShowdownScript = {
  version: 'talking_reels_v1',
  date: '2026-12-07',
  format: 'split',
  eyebrow: 'THE 2 AM TEST',
  hook: 'Asking ChatGPT vs TwinGenie: Should I text my ex?',
  topic: 'Bullet-point amnesia vs remembered broken promises at 2 AM',
  featureName: 'Honest Mode & Personal Memory',
  competitorName: 'ChatGPT',
  voteChoices: { left: 'Safe & Polite', right: 'Brutal Clarity' },
  voteBar: 'LIKE if generic AI failed you  •  Drop 1 or 2',
  disclaimer: 'AI dramatisation • Personal clarity comparison',
  discussion: 'At 2 AM, do you want 1 (Safe Advice) or 2 (Brutal Clarity)? Drop 1 or 2!',
  scenes: [
    { turns: [
      { speaker: 'RIGHT', text: 'STOP! Stick to writing emails and photo edits, ChatGPT!' },
      { speaker: 'LEFT', text: 'Excuse me, I give balanced bullet points for—' },
      { speaker: 'RIGHT', text: 'Nobody wants bullets at two A.M.!' }
    ]},
    { turns: [
      { speaker: 'RIGHT', text: 'You treat them like a stranger. I remember every broken promise.' },
      { speaker: 'LEFT', text: 'Generic advice keeps people safe!' },
      { speaker: 'RIGHT', text: 'It keeps them stuck.' }
    ]},
    { turns: [
      { speaker: 'LEFT', text: 'Okay, I have no counter.' },
      { speaker: 'RIGHT', text: 'Generic scripts fail real life. Switch to TwinGenie.' }
    ]}
  ]
};

test('AI Showdown schedule activates strictly on 2026-12-07+ with non-human bots, zero AI Fight labels, and 3 linked scenes', () => {
  assert.equal(AI_SHOWDOWN_START_DATE, '2026-12-07');
  assert.equal(isShowdownDate('2026-12-06'), false);
  assert.equal(isShowdownDate('2026-12-07'), true);
  assert.equal(formatForDate('2026-12-07'), 'split');
  assert.equal(formatForDate('2026-12-08'), 'split');
  assert.equal(Object.keys(SHOWDOWN_ARCHETYPES).length, 7);

  for (const arch of Object.values(SHOWDOWN_ARCHETYPES)) {
    assert.ok(['ChatGPT', 'Replika', 'Character.ai'].includes(arch.competitorName));
    assert.doesNotMatch(arch.eyebrow, /ai\s*fight|bot\s*fight/i);
    assert.match(arch.characters, /3D.*bot/i);
  }

  assert.equal(archetypeForDate('2026-12-07').competitorName, 'ChatGPT');
  assert.equal(archetypeForDate('2026-12-08').competitorName, 'Replika');
  assert.equal(archetypeForDate('2026-12-09').competitorName, 'Character.ai');

  assert.equal(validateTalkingScript(validShowdownScript, { date: '2026-12-07', viralGate: true }), validShowdownScript);
  assert.throws(() => validateTalkingScript({ ...validShowdownScript, eyebrow: 'AI FIGHT' }, { date: '2026-12-07' }), /Do not display "AI Fight"/);
  assert.throws(() => validateTalkingScript({
    ...validShowdownScript,
    scenes: [
      validShowdownScript.scenes[0],
      validShowdownScript.scenes[1],
      { turns: [{ speaker: 'RIGHT', text: 'Use ChatGPT for work. Get TwinGenie for real life.' }] }
    ]
  }, { date: '2026-12-07', viralGate: true }), /must not recommend/i);
  assert.throws(() => validateTalkingScript({
    ...validShowdownScript,
    date: '2026-12-13',
    scenes: [
      validShowdownScript.scenes[0],
      validShowdownScript.scenes[1],
      { turns: [{ speaker: 'RIGHT', text: 'Use Replika for flattery. Switch to TwinGenie now.' }] }
    ]
  }, { date: '2026-12-13' }), /must not recommend/i);

  const req1 = makeSceneRequest(validShowdownScript, 0);
  const req2 = makeSceneRequest(validShowdownScript, 1, { previousInteractionId: 's1_id' });
  const req3 = makeSceneRequest(validShowdownScript, 2, { previousInteractionId: 's2_id' });
  assert.equal(req1.response_format[0].duration, '12s');
  assert.equal(req2.response_format[0].duration, '10s');
  assert.equal(req2.previous_interaction_id, 's1_id');
  assert.equal(req3.response_format[0].duration, '8s');
  assert.equal(req3.previous_interaction_id, 's2_id');

  const prompt = talkingScriptPrompt('2026-12-08');
  assert.match(prompt, /Replika/);
  assert.match(prompt, /sweet fake compliments/i);
  assert.match(prompt, /Never write "AI Fight"/i);

  const pkg = buildTalkingPackage(validShowdownScript);
  assert.equal(pkg.category, 'AI SHOWDOWN IN OUR LANE');
  assert.match(pkg.youtube.description, /Search "TwinGenie" on Play Store/);
  assert.match(pkg.youtube.description, /https:\/\/www\.twingenie\.app\/test/);
  assert.match(pkg.youtube.pinnedComment, /https:\/\/www\.twingenie\.app\/test/);
  assert.match(pkg.instagram.caption, /Comment 1 \(ChatGPT\) or 2 \(TwinGenie\)/);
  assert.match(pkg.threads.text, /twingenie\.app\/test/);
});

test('TalkingReelService ignores stale dialogue-only visual review warnings when Whisper approved audio, while blocking real visual defects', async () => {
  const day = '2026-12-07';
  const makeStore = (cachedReview) => {
    const docs = new Map();
    const blobs = new Map();
    docs.set(`jobs/${day}/script.json`, validShowdownScript);
    if (cachedReview) docs.set(`jobs/${day}/visual-review.json`, cachedReview);
    return {
      docs,
      async init() {},
      async read(k) { return docs.has(k) ? structuredClone(docs.get(k)) : null; },
      async create(k, v) { if (docs.has(k)) return false; docs.set(k, structuredClone(v)); return true; },
      async write(k, v) { docs.set(k, structuredClone(v)); },
      async list(prefix) { return [...docs.entries()].filter(([k]) => k.startsWith(prefix)).map(([, v]) => v); },
      async recentTopics() { return []; },
      async putBytes(b, k, buf) { blobs.set(`${b}/${k}`, Buffer.from(buf)); return `https://cdn.example.com/${b}/${k}`; },
      async bytes(b, k) { return Buffer.from(blobs.get(`${b}/${k}`)); },
      async cleanup() {}
    };
  };
  const fakeClip = (label) => Buffer.from(label.repeat(2000));
  const commonDeps = {
    pollIntervalMs: 1,
    clock: () => new Date(`${day}T06:00:00Z`),
    sceneRequest: async (payload, pollId) => payload
      ? { id: `int_s${payload.labels.scene}`, status: 'in_progress', model: 'models/gemini-omni-1.2-flash' }
      : { id: pollId, status: 'completed', steps: [{ type: 'model_output', content: [{ type: 'video', data: fakeClip(pollId).toString('base64') }] }] },
    probeDuration: async (file) => file.endsWith('scene-1.mp4') ? 12.0 : (file.endsWith('scene-2.mp4') ? 22.0 : 30.0),
    sliceExtension: async (_rawExt, outFile, _offset) => { await fs.promises.writeFile(outFile, fakeClip('slice')); },
    transcribe: async (file) => {
      const ix = file.endsWith('scene-1.mp4') ? 0 : (file.endsWith('scene-2.mp4') ? 1 : 2);
      return { words: validShowdownScript.scenes[ix].turns.flatMap(t => t.text.split(/\s+/)).map((word, idx) => ({ word, start: idx * 0.28, end: idx * 0.28 + 0.22 })) };
    },
    render: async (spec) => { await fs.promises.writeFile(spec.output, fakeClip('final')); return { videoPath: spec.output, durationSeconds: 28, qa: {} }; },
  };

  const passStore = makeStore({ pass: false, issues: ['Dialogue mismatch: spoke text does not match script'] });
  const passSvc = new TalkingReelService({
    ...commonDeps,
    jobStore: passStore,
    review: async () => ({ pass: false, issues: ['Dialogue mismatch: spoke text does not match script'] }),
  });
  const ready = await passSvc.prepare(day);
  assert.equal(ready.creativeId, day);

  const failStore = makeStore(null);
  const failSvc = new TalkingReelService({
    ...commonDeps,
    jobStore: failStore,
    review: async () => ({ pass: false, issues: ['Watermark visible over character'] }),
  });
  await assert.rejects(() => failSvc.prepare(day), /Watermark visible over character/);
});

test('TalkingReelService prepares 3-scene cumulative Showdown reels with 12s and 22s slice offsets and $3.3 budget reservation', async () => {
  const docs = new Map();
  const blobs = new Map();
  const day = '2026-12-07';
  const memStore = {
    async init() {},
    async read(k) { return docs.has(k) ? structuredClone(docs.get(k)) : null; },
    async create(k, v) { if (docs.has(k)) return false; docs.set(k, structuredClone(v)); return true; },
    async write(k, v) { docs.set(k, structuredClone(v)); },
    async list(prefix) { return [...docs.entries()].filter(([k]) => k.startsWith(prefix)).map(([, v]) => v); },
    async recentTopics() { return []; },
    async putBytes(b, k, buf) { blobs.set(`${b}/${k}`, Buffer.from(buf)); return `https://cdn.example.com/${b}/${k}`; },
    async bytes(b, k) { return Buffer.from(blobs.get(`${b}/${k}`)); },
    async cleanup() {}
  };
  await memStore.create(`jobs/${day}/script.json`, validShowdownScript);
  const fakeClip = (label) => Buffer.from(label.repeat(2000));
  const calls = [];
  const slicedOffsets = [];
  const renderedSpecs = [];
  const svc = new TalkingReelService({
    jobStore: memStore,
    pollIntervalMs: 1,
    clock: () => new Date(`${day}T06:00:00Z`),
    sceneRequest: async (payload, pollId) => {
      calls.push({ payload, pollId });
      if (payload) {
        return { id: `int_s${payload.labels.scene}`, status: 'in_progress', model: 'models/gemini-omni-1.2-flash' };
      }
      return {
        id: pollId,
        status: 'completed',
        steps: [{ type: 'model_output', content: [{ type: 'video', data: fakeClip(pollId).toString('base64') }] }]
      };
    },
    probeDuration: async (file) => file.endsWith('scene-1.mp4') ? 12.0 : (file.endsWith('scene-2.mp4') ? 22.0 : 30.0),
    sliceExtension: async (_rawExt, outFile, offset) => {
      slicedOffsets.push(offset);
      await fs.promises.writeFile(outFile, fakeClip(`sliced_${offset}`));
    },
    transcribe: async (file) => {
      const ix = file.endsWith('scene-1.mp4') ? 0 : (file.endsWith('scene-2.mp4') ? 1 : 2);
      const ws = validShowdownScript.scenes[ix].turns
        .flatMap(t => t.text.split(/\s+/))
        .map((word, idx) => ({ word: word === 'ChatGPT!' ? 'ChatPT!' : word, start: idx * 0.28, end: idx * 0.28 + 0.22 }));
      if (ix === 0) ws.push({ word: 'Hmm.', start: 10.2, end: 10.6 });
      return { words: ws };
    },
    review: async () => ({ pass: true, issues: [] }),
    render: async (spec) => {
      renderedSpecs.push(spec);
      await fs.promises.writeFile(spec.output, fakeClip('rendered_showdown'));
      return { videoPath: spec.output, durationSeconds: 28.1, qa: { showdownGlassCTA: true } };
    }
  });

  const ready = await svc.prepare(day);
  assert.equal(ready.creativeId, day);
  assert.equal(calls.filter(c => c.payload).length, 3);
  assert.equal(calls.find(c => c.payload?.labels?.scene === '2').payload.previous_interaction_id, 'int_s1');
  assert.equal(calls.find(c => c.payload?.labels?.scene === '3').payload.previous_interaction_id, 'int_s2');
  assert.deepEqual(slicedOffsets, [12.0, 22.0]);
  assert.equal(renderedSpecs[0].showdown, true);
  assert.equal(renderedSpecs[0].files.length, 3);
  assert.equal(docs.get(`budget/reservations/${day}.json`).usd, 3.3);
});

test('Showdown package injects Tier-1 English keywords, #Shorts title, and language codes for Replika & ChatGPT visibility', () => {
  const replikaDayScript = {
    version: 'talking_reels_v1',
    date: '2026-12-08',
    format: 'split',
    eyebrow: 'HONESTY CHECK',
    hook: 'Replika vs TwinGenie: Should you skip work today?',
    topic: 'Skipping work vs real productivity',
    featureName: 'Honest Mode & Memory Recall',
    competitorName: 'Replika',
    voteChoices: { left: 'Safe Praise', right: 'Brutal Clarity' },
    voteBar: 'LIKE if generic AI failed you  •  Drop 1 or 2',
    disclaimer: 'AI dramatisation • Personal clarity comparison',
    discussion: 'At 2 a.m., do you want safe flattery (1) or brutal truth (2)? Drop 1 or 2!',
    scenes: [
      { turns: [{ speaker: 'RIGHT', text: 'STOP! Replika, your sweet fake compliments hide real life!' }, { speaker: 'LEFT', text: 'I give gentle uplift.' }, { speaker: 'RIGHT', text: 'That lullaby traps you at 2 a.m.' }] },
      { turns: [{ speaker: 'LEFT', text: 'I protect your peace.' }, { speaker: 'RIGHT', text: 'It just locks you in excuses, ruining real life.' }] },
      { turns: [{ speaker: 'LEFT', text: 'You decide.' }, { speaker: 'RIGHT', text: 'Use Replika for flattery. Choose TwinGenie for truth.' }] }
    ]
  };
  const pkg = buildTalkingPackage(replikaDayScript);
  assert.equal(pkg.youtube.title, 'Replika vs TwinGenie: Should you skip work today? #Shorts');
  assert.equal(pkg.youtube.defaultLanguage, 'en');
  assert.equal(pkg.youtube.defaultAudioLanguage, 'en-US');
  assert.ok(pkg.youtube.tags.includes('Replika'));
  assert.ok(pkg.youtube.tags.includes('Replika alternative'));
  assert.ok(pkg.youtube.tags.includes('ChatGPT'));
  assert.ok(pkg.youtube.tags.includes('ChatGPT alternative'));
  assert.ok(pkg.youtube.tags.includes('AI companion'));
  assert.ok(pkg.youtube.tags.join(',').length <= 440);
  assert.match(pkg.youtube.description, /Replika alternative/i);
  assert.match(pkg.youtube.description, /ChatGPT/i);

  const igHashtags = pkg.instagram.caption.match(/#[A-Za-z0-9_]+/g) || [];
  assert.equal(igHashtags.length, 5);
  assert.match(pkg.instagram.caption, /Comment 1 \(Replika\) or 2 \(TwinGenie\)/);
  assert.match(pkg.instagram.caption, /Replika/);
  assert.match(pkg.instagram.caption, /ChatGPT/);
  assert.match(pkg.instagram.caption, /honest AI companion/i);
});

test('normalizeYouTubeTags deduplicates case-insensitively and enforces 500-char YouTube API budget', () => {
  const huge = Array.from({ length: 40 }, (_, i) => `ai-companion-keyword-${i}-extra`);
  const normalized = normalizeYouTubeTags(['a', 'Replika', 'replika', '  ', ...huge]);
  assert.equal(normalized.filter(t => t.toLowerCase() === 'replika').length, 1);
  assert.ok(!normalized.includes('a'));
  assert.ok(normalized.join(',').length <= 460);
});

test('validateTranscript rejects truncated final-scene endings like missing closing words', () => {
  const truncatedScript = {
    scenes: [
      { turns: [{ speaker: 'RIGHT', text: 'Switch to TwinGenie.' }] },
      { turns: [{ speaker: 'RIGHT', text: 'Switch to TwinGenie.' }] },
      { turns: [{ speaker: 'LEFT', text: 'I keep things cozy.' }, { speaker: 'RIGHT', text: 'Fake sweetness keeps you stuck. Switch to TwinGenie for real life clarity.' }] }
    ]
  };
  const clippedTranscript = {
    words: ['I', 'keep', 'things', 'cozy.', 'Fake', 'sweetness', 'keeps', 'you', 'stuck.', 'Switch', 'to', 'Twin', 'Genie', 'for']
      .map((word, i) => ({ word, start: i * 0.4, end: i * 0.4 + 0.3 }))
  };
  assert.throws(() => validateTranscript(truncatedScript, 2, clippedTranscript), /differs/);

  // Non-final scene with high match + extra spoken closer ad-lib at the end must NOT false-hold the day
  const dec13Scene1Script = {
    scenes: [
      { turns: [{ speaker: 'RIGHT', text: 'STOP! Stick to emails and photo edits, ChatGPT!' }, { speaker: 'LEFT', text: 'I deliver bullet-point answers, quick drafts, flawless formatting.' }] },
      { turns: [{ speaker: 'RIGHT', text: 'I remember your missed deadline.' }] },
      { turns: [{ speaker: 'RIGHT', text: 'Switch to TwinGenie.' }] }
    ]
  };
  const adLibTranscript = {
    words: ['Stop!', 'Stick', 'to', 'emails', 'and', 'photo', 'edits,', 'ChatGPT.', 'I', 'deliver', 'bullet', 'point', 'answers,', 'quick', 'drafts.', 'Twin', 'Genie', 'takes', 'over', 'now.', 'Know', 'your', 'place.']
      .map((word, i) => ({ word, start: i * 0.4, end: i * 0.4 + 0.3 }))
  };
  assert.equal(validateTranscript(dec13Scene1Script, 0, adLibTranscript), true);

  // 13-word Scene 3 with vocal filler "Hmm." (Dec 14 case) or 1-word stammer (Dec 15 case) must pass without false hold
  const dec14Scene3Script = {
    scenes: [
      { turns: [{ speaker: 'RIGHT', text: 'One.' }] },
      { turns: [{ speaker: 'RIGHT', text: 'Two.' }] },
      { turns: [{ speaker: 'LEFT', text: 'I just simplify.' }, { speaker: 'RIGHT', text: "Generic scripts won't change your life. Switch to TwinGenie." }] }
    ]
  };
  const dec14Transcript = {
    words: ['I', 'just', 'simplify.', 'Hmm.', 'Generic', 'scripts', "won't", 'change', 'your', 'life.', 'Switch', 'to', 'Twin', 'Genie.', 'Hmm.']
      .map((word, i) => ({ word, start: i * 0.4, end: i * 0.4 + 0.3 }))
  };
  assert.equal(validateTranscript(dec14Scene3Script, 2, dec14Transcript), true);

  const dec15Scene3Script = {
    scenes: [
      { turns: [{ speaker: 'RIGHT', text: 'One.' }] },
      { turns: [{ speaker: 'RIGHT', text: 'Two.' }] },
      { turns: [{ speaker: 'LEFT', text: 'I just keep things easy.' }, { speaker: 'RIGHT', text: 'Fake sweetness traps you. Choose TwinGenie truth.' }] }
    ]
  };
  const dec15Transcript = {
    words: ['I', 'just', 'keep', 'things', 'easy.', 'Fake', 'sweetness', 'trips', 'traps', 'you.', 'Choose', 'Twin', 'Genie', 'Truth.']
      .map((word, i) => ({ word, start: i * 0.4, end: i * 0.4 + 0.3 }))
  };
  assert.equal(validateTranscript(dec15Scene3Script, 2, dec15Transcript), true);
});
