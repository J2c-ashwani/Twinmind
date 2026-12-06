-- Idempotent seed for all missing Life Coach program_days (days 4-30 of Daily Gratitude + all days for 6 unseeded programs)
-- Generated cleanly from backend/src/db/life_coach_days_seed.js
BEGIN;

INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 4, 'Notice Tiny Joys', 'Spot ordinary moments that quietly lift your mood', 'Welcome to Day 4. What small 30-second moment today brought you a flicker of warmth or relief?', 'Write down 3 microscopic moments you almost missed today.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 4);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 5, 'Body Appreciation', 'Thank your body for what it carries you through', 'Day 5 focuses on your body. Beyond how it looks, what is one quiet thing your body did for you today?', 'Place a hand on your chest and thank your body for 2 daily functions it performs automatically.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 5);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 6, 'Sensory Anchor', 'Ground gratitude in sound, taste, and light', 'What sensory detail today — a sound, smell, flavor, or pocket of light — felt grounding?', 'Pause during one meal or drink today and name 3 textures or flavors slowly.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 6);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 7, 'Week 1 Reflection', 'Notice what seven days of attention shifted', 'Congratulations on completing Week 1! Which gratitude moment surprised you most this week?', 'Re-read your notes from Days 1–6 and underline a pattern in what nourishes you.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 7);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 8, 'Effort Over Outcome', 'Appreciate your persistence, not only finished results', 'Day 8: Where did you show up with honest effort this week, even if the outcome is still unfolding?', 'Write a two-sentence thank-you note to yourself for trying when it was not easy.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 8);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 9, 'Quiet Supporters', 'Recognize background help from people you rarely thank', 'Think about someone whose small daily work made your week smoother. Who came to mind?', 'Send a 1-sentence genuine thank-you message to someone today.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 9);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 10, 'Friction Turning Into Clarity', 'Find what a tough moment protected or taught you', 'Without forcing fake positivity, what did a recent frustrating situation help you see more clearly?', 'Write: "That challenge was hard, and it showed me I value..."'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 10);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 11, 'Home Comforts', 'Reconnect with the shelter and tools around you', 'Look around the room you are in right now. Which everyday object quietly makes your life easier?', 'Pick 3 ordinary items in your space and notice how life feels with them vs. without them.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 11);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 12, 'Unspoken Strengths', 'Notice traits you rely on without praising', 'What personality trait helped you handle stress this month that you usually take for granted?', 'List 2 strengths friends come to you for, and recall one moment you used each.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 12);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 13, 'Learning From Mistakes', 'Turn self-criticism into gratitude for growth', 'Think of a past mistake you used to cringe at. How did it upgrade how you move now?', 'Reframe one lingering regret into a lesson you now carry forward.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 13);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 14, 'Midpoint Check-In', 'Measure how your baseline attention has evolved', 'Two weeks in! Has your mind been scanning for what is missing, or noticing what is present?', 'Rate your calm from 1 to 10 today and jot down one habit worth keeping.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 14);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 15, 'Nature & Sky', 'Connect gratitude to the natural world around you', 'When did you last notice the sky, trees, breeze, or sunlight without rushing past it?', 'Step outside or look out a window for 2 minutes and describe 3 natural details.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 15);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 16, 'Creative Sparks', 'Thank music, stories, or ideas that kept you company', 'What song, film, book, or line from a conversation lifted you during a hard week?', 'Queue one piece of music or art that steadies you and listen without multitasking.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 16);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 17, 'Boundaries & Rest', 'Appreciate saying no when your energy needed protection', 'Day 17: Where did resting or saying no recently protect your peace?', 'Write down one boundary you are glad you kept this month.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 17);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 18, 'Forgiving Yourself Gently', 'Release harsh self-talk with steadier gratitude', 'What part of yourself needs appreciation instead of criticism today?', 'Say or write one compassionate sentence you would offer a tired friend.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 18);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 19, 'Shared Laughter', 'Recall humor that broke heavy tension', 'When did a real laugh — even a tired laugh — lighten your shoulders recently?', 'Remember who or what made you laugh lately and capture that memory in a line.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 19);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 20, 'Skills You Built', 'Acknowledge competence earned step by step', 'What do you handle effortlessly today that felt intimidating two years ago?', 'Write down 3 skills you built through patience and repetition.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 20);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 21, 'Week 3 Anchor', 'See what genuinely fuels your daily mood', 'Three weeks in: What kind of gratitude feels deepest for you — people, progress, or simple calm?', 'Pick one daily trigger (morning tea, commute, bedtime) to pair with one grateful thought.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 21);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 22, 'Unexpected Detours', 'Honor doors that closed for a wiser path', 'Look back a year or two: what rejected plan ended up sparing you or redirecting you well?', 'Describe one detour that turned out kinder than your original plan.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 22);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 23, 'Tools & Technology', 'Notice clean access, connection, and learning', 'What piece of knowledge, access, or connection did today give you that once felt out of reach?', 'Pause before opening your phone next time and appreciate one real benefit it enables.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 23);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 24, 'Emotional Honesty', 'Thank your feelings for acting as honest signals', 'Even heavy emotions protect boundaries. What feeling recently tried to show you what matters?', 'Name your loudest feeling today and thank it for its signal before letting it soften.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 24);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 25, 'A Memory Worth Keeping', 'Revisit a moment that still warms you', 'Tell me about one personal memory that always brings back a quiet smile.', 'Spend 2 minutes picturing the details of that memory — place, light, and feeling.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 25);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 26, 'Future Self Gift', 'Thank the habits you are planting right now', 'What small choice are you making today that your future self six months from now will thank you for?', 'Write one tiny promise for tomorrow that takes under 5 minutes.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 26);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 27, 'Generosity & Giving', 'Feel how offering care steadies your own heart', 'When did helping, listening, or encouraging someone else end up grounding you too?', 'Do one discreet kind act today — hold space, share praise, or lend a hand.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 27);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 28, 'Calm Mornings & Evenings', 'Build gratitude into transitions', 'What transition part of your day needs more gentleness — waking up or winding down?', 'Choose one transition tonight and replace scrolling with 3 slow breaths and 1 thankfulness.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 28);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 29, 'Resilience Inventory', 'Honor everything you survived to stand here today', 'Day 29: Looking back across hard seasons, what quietly kept you going until today?', 'Write: "I am still here, and I credit..." with 3 honest truths.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 29);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '0ea18930-ffd4-4252-a100-9e0ff82f98a9', 30, '30-Day Gratitude Manifesto', 'Carry gratitude forward as a lived lens', 'You reached Day 30! How has practicing gratitude daily changed the way you talk to yourself?', 'Write your 3-line personal gratitude rule for tough weeks ahead.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '0ea18930-ffd4-4252-a100-9e0ff82f98a9' AND day_number = 30);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'af98527d-2e85-41d9-88da-e56ca81b8d63', 1, 'Mapping Your Nervous System', 'Separate acute worry from physical stress response', 'Welcome to Day 1 of Anxiety Relief Journey. When worry spikes today, what is the very first clue your body gives you?', 'Notice 3 physical signs of worry today without trying to fix them right away.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'af98527d-2e85-41d9-88da-e56ca81b8d63')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'af98527d-2e85-41d9-88da-e56ca81b8d63' AND day_number = 1);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'af98527d-2e85-41d9-88da-e56ca81b8d63', 2, 'Physiological Sigh & Downshift', 'Calm heart rate quickly using exhale-focused breathing', 'Your breath signals safety faster than thoughts can. How tense are your shoulders and jaw right now on a 1–10 scale?', 'Practice 5 slow double-inhale sighs with long, unhurried exhales.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'af98527d-2e85-41d9-88da-e56ca81b8d63')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'af98527d-2e85-41d9-88da-e56ca81b8d63' AND day_number = 2);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'af98527d-2e85-41d9-88da-e56ca81b8d63', 3, 'Thought vs. Fact Filtering', 'Untangle anxious predictions from observable facts', 'Anxiety often disguises guesses as certainties. What worry has been repeating in your head like a headline today?', 'Write your worry in column A, then list 2 strictly observable facts in column B.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'af98527d-2e85-41d9-88da-e56ca81b8d63')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'af98527d-2e85-41d9-88da-e56ca81b8d63' AND day_number = 3);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'af98527d-2e85-41d9-88da-e56ca81b8d63', 4, 'Reducing Hidden Stimuli', 'Spot caffeine, doomscrolling, and urgency traps', 'Looking closely at yesterday, what digital habit or schedule habit amplified your background agitation?', 'Set one 60-minute screen-free buffer today — ideally right before sleep or right after waking.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'af98527d-2e85-41d9-88da-e56ca81b8d63')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'af98527d-2e85-41d9-88da-e56ca81b8d63' AND day_number = 4);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'af98527d-2e85-41d9-88da-e56ca81b8d63', 5, 'Worry Scheduling', 'Contain endless rumination into a bounded 10-minute slot', 'What happens when a non-urgent worry pops up while you are trying to work or rest?', 'Write nagging worries on a quick list to review at 6 PM for 10 minutes instead of all day.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'af98527d-2e85-41d9-88da-e56ca81b8d63')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'af98527d-2e85-41d9-88da-e56ca81b8d63' AND day_number = 5);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'af98527d-2e85-41d9-88da-e56ca81b8d63', 6, 'Tiny Action Momentum', 'Break paralysis by acting on one 2-minute step', 'Avoidance feeds anxiety more than difficulty does. Which small avoided task has been weighing on you quietly?', 'Complete just the first 2 minutes of that task without judging the whole finish line.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'af98527d-2e85-41d9-88da-e56ca81b8d63')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'af98527d-2e85-41d9-88da-e56ca81b8d63' AND day_number = 6);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'af98527d-2e85-41d9-88da-e56ca81b8d63', 7, 'Your Personal Calm Playbook', 'Build a repeatable protocol for future flare-ups', 'You made it to Day 7! Out of breathing, fact-checking, boundaries, and tiny action, which tool steadied you most?', 'Write a 3-step emergency card you can open the next time overwhelm starts rising.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'af98527d-2e85-41d9-88da-e56ca81b8d63')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'af98527d-2e85-41d9-88da-e56ca81b8d63' AND day_number = 7);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'd214f79d-e710-41fb-b579-f25d26d9bf96', 1, 'Honest Confidence Audit', 'Identify where self-doubt shrinks your voice', 'Welcome to Confidence Builder Day 1. In which area — work, social settings, or creative risks — do you second-guess yourself fastest?', 'Rate your confidence 1–10 across work, relationships, and decisions, and circle the lowest one.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'd214f79d-e710-41fb-b579-f25d26d9bf96')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'd214f79d-e710-41fb-b579-f25d26d9bf96' AND day_number = 1);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'd214f79d-e710-41fb-b579-f25d26d9bf96', 2, 'Silencing the Inner Heckler', 'Spot harsh all-or-nothing self-talk early', 'What exact sentence does your inner critic repeat whenever you are about to try something visible?', 'Rewrite that critical sentence in the plain tone a fair mentor would actually use.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'd214f79d-e710-41fb-b579-f25d26d9bf96')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'd214f79d-e710-41fb-b579-f25d26d9bf96' AND day_number = 2);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'd214f79d-e710-41fb-b579-f25d26d9bf96', 3, 'Keeping Micro-Promises', 'Earn self-trust through tiny finished commitments', 'Self-confidence grows when your brain trusts that you follow through. What tiny 5-minute promise can you finish today?', 'Pick one tiny promise and complete it before tonight to register a clean win.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'd214f79d-e710-41fb-b579-f25d26d9bf96')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'd214f79d-e710-41fb-b579-f25d26d9bf96' AND day_number = 3);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'd214f79d-e710-41fb-b579-f25d26d9bf96', 4, 'Posture & Vocal Grounding', 'Use physical presence to signal calm certainty', 'Notice how you sit or speak when feeling unsure. What changes when your spine lengthens and you slow down 10%?', 'Before one conversation today, drop your shoulders, exhale, and speak your first sentence slower.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'd214f79d-e710-41fb-b579-f25d26d9bf96')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'd214f79d-e710-41fb-b579-f25d26d9bf96' AND day_number = 4);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'd214f79d-e710-41fb-b579-f25d26d9bf96', 5, 'Stop Pre-Apologizing', 'Drop unnecessary qualifiers like "just" or "sorry"', 'Where do you catch yourself cushioning reasonable requests with extra apologies?', 'Replace one unnecessary "Sorry to bother..." today with a direct, warm "Could we..." or "Thank you for..."'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'd214f79d-e710-41fb-b579-f25d26d9bf96')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'd214f79d-e710-41fb-b579-f25d26d9bf96' AND day_number = 5);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'd214f79d-e710-41fb-b579-f25d26d9bf96', 6, 'Evidence Locker', 'Collect concrete proof of your competence', 'Imposter feelings thrive when we forget real wins. Tell me about a challenge you solved even though you doubted yourself at first.', 'Write 5 real problems you have handled over the last year in a quick note on your phone.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'd214f79d-e710-41fb-b579-f25d26d9bf96')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'd214f79d-e710-41fb-b579-f25d26d9bf96' AND day_number = 6);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'd214f79d-e710-41fb-b579-f25d26d9bf96', 7, 'Midpoint Calibration', 'Review Week 1 wins and refine your focus', 'One week in! Which shift — vocal pacing, fewer apologies, or keeping micro-promises — changed how you felt most?', 'Write one area where you showed slightly more courage this week than last week.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'd214f79d-e710-41fb-b579-f25d26d9bf96')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'd214f79d-e710-41fb-b579-f25d26d9bf96' AND day_number = 7);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'd214f79d-e710-41fb-b579-f25d26d9bf96', 8, 'Reframing Awkward Moments', 'Recover from missteps without spiraling for days', 'What small awkward moment tends to replay in your mind far longer than anyone else remembers?', 'Ask: "Would I judge a friend this harshly for the same slip?" and write the fairer take.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'd214f79d-e710-41fb-b579-f25d26d9bf96')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'd214f79d-e710-41fb-b579-f25d26d9bf96' AND day_number = 8);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'd214f79d-e710-41fb-b579-f25d26d9bf96', 9, 'Clean Boundaries', 'Hold your time and energy with calm directness', 'Confidence includes saying no without writing a three-paragraph excuse. Where do you feel overcommitted right now?', 'Practice a polite, firm 1-sentence "No" or "Not this week, thanks" when pressure shows up.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'd214f79d-e710-41fb-b579-f25d26d9bf96')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'd214f79d-e710-41fb-b579-f25d26d9bf96' AND day_number = 9);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'd214f79d-e710-41fb-b579-f25d26d9bf96', 10, 'Asking Directly', 'Make clear requests instead of hinting and hoping', 'What feedback, support, or opportunity have you hesitated to ask for directly?', 'Draft one crisp, respectful ask in 2 sentences and send or schedule it if ready.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'd214f79d-e710-41fb-b579-f25d26d9bf96')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'd214f79d-e710-41fb-b579-f25d26d9bf96' AND day_number = 10);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'd214f79d-e710-41fb-b579-f25d26d9bf96', 11, 'Preparation Without Perfectionism', 'Prepare thoroughly, then ship at 85% instead of stalling', 'Where does waiting to feel "100% ready" keep your best work stuck in drafts?', 'Share, submit, or test one work-in-progress today before polishing it to death.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'd214f79d-e710-41fb-b579-f25d26d9bf96')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'd214f79d-e710-41fb-b579-f25d26d9bf96' AND day_number = 11);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'd214f79d-e710-41fb-b579-f25d26d9bf96', 12, 'Holding Eye Contact & Pauses', 'Stay calm during silence instead of rushing to fill it', 'Why do silences in meetings or social talks make us rush to explain?', 'In one conversation today, pause for 2 full beats after finishing your point.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'd214f79d-e710-41fb-b579-f25d26d9bf96')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'd214f79d-e710-41fb-b579-f25d26d9bf96' AND day_number = 12);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'd214f79d-e710-41fb-b579-f25d26d9bf96', 13, 'Handling Criticism Cleanly', 'Extract useful feedback while rejecting disrespect', 'How do you usually react inside when someone critiques something you cared about?', 'Separate any recent feedback into: (1) Useful data, and (2) Tone/noise you can let go of.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'd214f79d-e710-41fb-b579-f25d26d9bf96')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'd214f79d-e710-41fb-b579-f25d26d9bf96' AND day_number = 13);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'd214f79d-e710-41fb-b579-f25d26d9bf96', 14, 'Your Bold Next Step', 'Lock in a brave goal backed by daily evidence', 'Day 14! You have built two weeks of evidence. What next step feels meaningfully stretching — yet totally doable?', 'Commit to one visible action for the next 7 days and name how you will celebrate completing it.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'd214f79d-e710-41fb-b579-f25d26d9bf96')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'd214f79d-e710-41fb-b579-f25d26d9bf96' AND day_number = 14);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '5f7eb1fa-9049-492f-a287-492585a8667c', 1, 'Emotional Vocabulary', 'Move past "fine" or "stressed" to exact feeling words', 'Welcome to Day 1 of Emotional Intelligence Mastery. Beyond tired, okay, or stressed, what two exact emotions are present in you right now?', 'Use three specific words (e.g., restless, hopeful, guarded) during three check-ins today.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '5f7eb1fa-9049-492f-a287-492585a8667c')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '5f7eb1fa-9049-492f-a287-492585a8667c' AND day_number = 1);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '5f7eb1fa-9049-492f-a287-492585a8667c', 2, 'The 90-Second Wave', 'Observe emotional adrenaline crest before reacting', 'Notice how fast an irritation wants an instant reply. How does a trigger feel in the first 30 seconds?', 'Next time annoyance flares today, pause for 90 quiet seconds before typing or speaking.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '5f7eb1fa-9049-492f-a287-492585a8667c')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '5f7eb1fa-9049-492f-a287-492585a8667c' AND day_number = 2);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '5f7eb1fa-9049-492f-a287-492585a8667c', 3, 'Trigger Root Causes', 'Uncover what unmet value hides beneath frustration', 'Think of the last thing that irritated you disproportionate to the moment. Which core value or need felt brushed aside?', 'Complete: "When X happened, it stung because I need/value..."'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '5f7eb1fa-9049-492f-a287-492585a8667c')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '5f7eb1fa-9049-492f-a287-492585a8667c' AND day_number = 3);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '5f7eb1fa-9049-492f-a287-492585a8667c', 4, 'Mindful Self-Regulation', 'Reset between high-pressure conversations cleanly', 'How cleanly do you switch gears after a draining meeting or argument?', 'Take 60 seconds after any stressful call to stand, shake out your hands, and drop shoulders.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '5f7eb1fa-9049-492f-a287-492585a8667c')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '5f7eb1fa-9049-492f-a287-492585a8667c' AND day_number = 4);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '5f7eb1fa-9049-492f-a287-492585a8667c', 5, 'Spot Emotional Contagion', 'Sense others’ moods without absorbing them as yours', 'Whose stress or urgency do you tend to soak up like a sponge?', 'Repeat silently: "That feeling belongs to their plate, not mine — I can care without drowning."'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '5f7eb1fa-9049-492f-a287-492585a8667c')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '5f7eb1fa-9049-492f-a287-492585a8667c' AND day_number = 5);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '5f7eb1fa-9049-492f-a287-492585a8667c', 6, 'Empathy vs. Fixing', 'Listen to understand before offering solutions', 'When someone vents to you, do you rush to fix the problem or validate the feeling first?', 'In one talk today, reflect back what you heard ("That sounds exhausting") before giving advice.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '5f7eb1fa-9049-492f-a287-492585a8667c')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '5f7eb1fa-9049-492f-a287-492585a8667c' AND day_number = 6);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '5f7eb1fa-9049-492f-a287-492585a8667c', 7, 'Week 1 Synthesis', 'Audit your awareness and reaction speed', 'Week 1 complete! Where did pausing before reacting change the outcome of a moment this week?', 'Jot down one trigger you navigated better than you would have a month ago.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '5f7eb1fa-9049-492f-a287-492585a8667c')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '5f7eb1fa-9049-492f-a287-492585a8667c' AND day_number = 7);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '5f7eb1fa-9049-492f-a287-492585a8667c', 8, 'Reading Subtext Gently', 'Listen for unmet worries beneath sharp or quiet replies', 'Think of someone who seemed distant or snappy recently. What quiet pressure might be sitting behind their words?', 'Separate literal words from possible unspoken feelings without mind-reading blindly.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '5f7eb1fa-9049-492f-a287-492585a8667c')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '5f7eb1fa-9049-492f-a287-492585a8667c' AND day_number = 8);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '5f7eb1fa-9049-492f-a287-492585a8667c', 9, 'Non-Violent Observation', 'Describe behavior factually without labels or blame', 'When discussing friction, we often jump to "You always..." How does framing just what happened sound instead?', 'Rewrite one grievance starting strictly with observable facts + "I felt...".'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '5f7eb1fa-9049-492f-a287-492585a8667c')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '5f7eb1fa-9049-492f-a287-492585a8667c' AND day_number = 9);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '5f7eb1fa-9049-492f-a287-492585a8667c', 10, 'Repair Over Pride', 'Step toward clean repair after tension instead of icing out', 'What usually blocks you from initiating calm repair after a misunderstanding?', 'Identify one small tense thread worth clarifying cleanly instead of letting it linger.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '5f7eb1fa-9049-492f-a287-492585a8667c')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '5f7eb1fa-9049-492f-a287-492585a8667c' AND day_number = 10);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '5f7eb1fa-9049-492f-a287-492585a8667c', 11, 'Assertiveness With Warmth', 'Hold firmness and respect at the same time', 'Where do you swing between holding back quietly and snapping abruptly?', 'Draft a sentence that holds your boundary calmly without heat or apology.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '5f7eb1fa-9049-492f-a287-492585a8667c')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '5f7eb1fa-9049-492f-a287-492585a8667c' AND day_number = 11);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '5f7eb1fa-9049-492f-a287-492585a8667c', 12, 'Emotional Agility Under Change', 'Adapt plans cleanly when uncertainty lands', 'How do you react internally when carefully made plans shift last-minute?', 'Name one uncontrollable variable this week and identify one controllable step alongside it.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '5f7eb1fa-9049-492f-a287-492585a8667c')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '5f7eb1fa-9049-492f-a287-492585a8667c' AND day_number = 12);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '5f7eb1fa-9049-492f-a287-492585a8667c', 13, 'Defensiveness Radar', 'Notice when ego protects itself instead of hearing truth', 'What physical signal tells you your defenses just went up during feedback?', 'Notice your posture when hearing correction today, unclench hands, and ask one clarifying question.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '5f7eb1fa-9049-492f-a287-492585a8667c')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '5f7eb1fa-9049-492f-a287-492585a8667c' AND day_number = 13);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '5f7eb1fa-9049-492f-a287-492585a8667c', 14, 'Week 2 Review', 'Track empathy and clarity in real relationships', 'Two weeks done! Which conversation felt noticeably warmer or clearer because of how you listened?', 'Write down two insights you learned about someone else simply by slowing down.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '5f7eb1fa-9049-492f-a287-492585a8667c')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '5f7eb1fa-9049-492f-a287-492585a8667c' AND day_number = 14);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '5f7eb1fa-9049-492f-a287-492585a8667c', 15, 'Shame vs. Guilt', 'Distinguish "I did wrong" from "I am flawed"', 'When you mess up, do you focus on repairing the error or attacking your character?', 'Turn one self-blaming thought into a concrete repair step today.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '5f7eb1fa-9049-492f-a287-492585a8667c')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '5f7eb1fa-9049-492f-a287-492585a8667c' AND day_number = 15);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '5f7eb1fa-9049-492f-a287-492585a8667c', 16, 'Joy Expansion', 'Share good news actively and receive praise gracefully', 'How comfortably do you celebrate your own wins without minimizing them?', 'When someone compliments you today, reply simply: "Thank you — I worked hard on that."'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '5f7eb1fa-9049-492f-a287-492585a8667c')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '5f7eb1fa-9049-492f-a287-492585a8667c' AND day_number = 16);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '5f7eb1fa-9049-492f-a287-492585a8667c', 17, 'Navigating Difficult Personalities', 'Stay grounded around blame-shifters or chaos', 'Which communication style drains your patience quickest right now?', 'Plan a 1-line calm boundary you will use with high-drama dynamics ("Let’s revisit once we have facts").'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '5f7eb1fa-9049-492f-a287-492585a8667c')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '5f7eb1fa-9049-492f-a287-492585a8667c' AND day_number = 17);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '5f7eb1fa-9049-492f-a287-492585a8667c', 18, 'Values-Driven Decisions', 'Align big choices with emotional truth and logic', 'Is there a choice on your plate where logic says yes while your gut tightens?', 'List your top 3 core values and check whether your current priority matches them.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '5f7eb1fa-9049-492f-a287-492585a8667c')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '5f7eb1fa-9049-492f-a287-492585a8667c' AND day_number = 18);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '5f7eb1fa-9049-492f-a287-492585a8667c', 19, 'Co-Regulation Leadership', 'Set calm tone in tense rooms or calls', 'People borrow the nervous system steadiness of the calmest voice in the room. When can you bring grounded energy today?', 'Enter one meeting or family call intentionally 15% slower and steadier.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '5f7eb1fa-9049-492f-a287-492585a8667c')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '5f7eb1fa-9049-492f-a287-492585a8667c' AND day_number = 19);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '5f7eb1fa-9049-492f-a287-492585a8667c', 20, 'Compassion Without Burnout', 'Support others while guarding emotional reserves', 'Where does caring deeply start tipping into resentment because your own tank is empty?', 'Identify one restorative activity you will protect non-negotiably this week.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '5f7eb1fa-9049-492f-a287-492585a8667c')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '5f7eb1fa-9049-492f-a287-492585a8667c' AND day_number = 20);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '5f7eb1fa-9049-492f-a287-492585a8667c', 21, 'EQ Mastery Integration', 'Lock in your emotional operating principles', 'Day 21 — mastery reached! Looking back across three weeks, what emotional habit changed your daily life most?', 'Write your 3 personal EQ rules for pausing, listening, and holding boundaries cleanly.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '5f7eb1fa-9049-492f-a287-492585a8667c')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '5f7eb1fa-9049-492f-a287-492585a8667c' AND day_number = 21);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 1, 'Career North Star', 'Clarify what meaningful impact and growth look like for you', 'Welcome to Career Growth Accelerator Day 1. One year from today, what would make you genuinely proud of your work trajectory?', 'Write a clear 2-sentence target for your next 12 months of career growth.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 1);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 2, 'Energy & Impact Audit', 'Separate high-leverage tasks from busywork', 'Which recurring work task drains your energy while moving the needle almost zero?', 'Highlight your top 2 high-leverage activities this week vs. 2 low-impact time sinks.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 2);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 3, 'Deep Work Blocks', 'Protect uninterrupted focus for hard craft', 'How many clean 45-minute distraction-free blocks do you actually protect in a week?', 'Schedule one non-negotiable 45-minute deep work block tomorrow and turn off pings.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 3);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 4, 'Skill Gap Mapping', 'Spot the 1–2 capabilities multiplying your value', 'What single skill, if sharpened noticeably in 90 days, would expand your career options fastest?', 'Pick one high-ROI skill and find one 20-minute learning/practice slot this week.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 4);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 5, 'Visible Impact Log', 'Track metrics, wins, and solved problems weekly', 'If asked today what your biggest contribution this quarter was, how quickly could you summarize it with numbers?', 'Start a "Brag / Impact Log" doc and enter 3 real outcomes you drove recently.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 5);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 6, 'Stakeholder Alignment', 'Understand what decision-makers actually measure', 'Do you know your manager’s or clients’ top 2 headaches this quarter?', 'Write down what success looks like for your main stakeholder right now.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 6);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 7, 'Week 1 Calibration', 'Tighten focus and cut non-essential drag', 'Week 1 complete! Which change freed up real momentum or clarity for you this week?', 'Drop or delegate 1 low-value commitment before Monday begins.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 7);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 8, 'Proactive Problem Solving', 'Bring proposed solutions alongside blockers', 'When escalating an obstacle, do you bring options or only report the fire?', 'For your next tricky issue, draft Option A (fast), Option B (thorough), and your recommendation.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 8);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 9, 'Clear Written Updates', 'Communicate status, risks, and asks cleanly', 'Where could tighter asynchronous updates save back-and-forth meetings for your team?', 'Send one crisp bullet-point update (Progress / Blocker / Next step) cleanly today.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 9);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 10, 'Managing Up Cleanly', 'Clarify priorities before spinning on wrong work', 'Are there any ambiguous expectations on your current project that deserve a 5-minute alignment?', 'Send one clarifying check ("Confirming priority is A before B — sound right?").'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 10);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 11, 'Feedback Seeking', 'Invite specific actionable critique before reviews', 'Instead of "How am I doing?", what specific aspect of your work wants honest eyes right now?', 'Ask a trusted peer or lead: "What is one thing I could sharpen on this deliverable?"'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 11);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 12, 'Say No With Strategy', 'Protect scope cleanly without looking unhelpful', 'Where does saying yes to everything dilute the quality of your flagship work?', 'Practice trading priorities: "I can take X on if we move Y to next week — which wins?"'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 12);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 13, 'Networking With Substance', 'Maintain genuine peer ties before you need a favor', 'Who in your industry or network do you respect whose work you haven’t caught up on lately?', 'Send a warm, zero-ask note sharing a thoughtful observation on someone’s work.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 13);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 14, 'Mid-Program Sprint Check', 'Audit progress halfway through 30 days', 'Two weeks down! How much sharper do your weekly priorities and communication feel?', 'Pick one stalled career initiative and identify its very next physical milestone.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 14);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 15, 'Public Voice & Ownership', 'Share lessons and speak up clearly in key rooms', 'Where do you hold smart insights quietly in meetings until someone else says them?', 'Commit to sharing one structured point early in your next group meeting.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 15);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 16, 'Building Leverage Systems', 'Turn repeated work into templates, docs, or checklists', 'What annoying thing have you solved three times manually this month?', 'Spend 15 minutes turning one repeated workflow into a reusable checklist or template.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 16);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 17, 'Negotiation Readiness', 'Prepare market value and proof calmly', 'When discussing scope, rates, or promotion, what concrete value stories back you up?', 'Document 3 quantifiable problems you prevented, sped up, or unlocked.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 17);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 18, 'Decisive Trade-Offs', 'Choose fast on reversible calls so energy stays sharp', 'Which reversible decision have you been overthinking for days?', 'Classify open choices as Type 1 (hard to reverse) vs Type 2 (reversible), and settle one Type 2 today.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 18);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 19, 'Cross-Functional Influence', 'Build trust across teams without formal authority', 'Who outside your immediate circle impacts whether your projects succeed smoothly?', 'Offer 15 minutes of proactive context-sharing or help to an adjacent teammate.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 19);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 20, 'Preventing Career Burnout', 'Build sustainable pace over sporadic heroics', 'Where are late-night pushes compensating for unclear boundaries or weak planning?', 'Define one clear daily shutdown ritual to separate work from recovery cleanly.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 20);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 21, 'Week 3 Reflection', 'Check visibility, leverage, and energy balance', 'Three weeks complete! What conversation or boundary felt most empowering this week?', 'Update your Impact Log with Week 3 concrete outcomes.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 21);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 22, 'Mentorship Both Ways', 'Learn from seniors while sharpening juniors', 'What practical shortcut you learned the hard way would save someone earlier on months?', 'Offer clear actionable advice or feedback to one teammate or peer today.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 22);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 23, 'Handling High-Stakes Pushback', 'Stay data-led and composed under scrutiny', 'How steady do you stay when an idea you care about gets tough questions?', 'Prepare a calm 3-point defense for your top recommendation — pros, risks, mitigation.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 23);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 24, 'Storytelling For Leadership', 'Frame work around user pain and business stakes', 'When pitching ideas, do you start with implementation details or the problem it solves?', 'Rewrite one project pitch leading with "Who hurts today & what improves if we do this".'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 24);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 25, 'Spot Emerging Trends', 'Scan shifts changing your craft over the next 2 years', 'What new tool or shift in your field are peers still ignoring that you can learn early?', 'Read or build with one emerging workflow for 25 focused minutes today.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 25);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 26, 'Reclaiming Deep Creativity', 'Step away from inbox reactivity into big thinking', 'If you blocked 2 hours with zero Slack/email for pure strategy, what question would you tackle?', 'Capture that strategic question and outline 3 bold approaches to it.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 26);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 27, '90-Day Promotion/Growth Plan', 'Map the next concrete leap clearly', 'Looking ahead 90 days, what measurable milestone makes your next career step undeniable?', 'Write 3 milestones across Execution, Ownership, and Visibility for the next quarter.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 27);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 28, 'Pitching Yourself Clearly', 'Explain what you do and excel at in 20 seconds', 'How cleanly can you describe your unique value when someone asks what you specialize in?', 'Draft and say aloud your crisp 2-sentence professional positioning statement.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 28);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 29, 'Pruning Dead Projects', 'Release outdated goals gracefully to back winners', 'What lingering side obligation deserves a clean sunset so your main bet wins?', 'Decide cleanly on 1 commitment to pause or sunset this month.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 29);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f', 30, 'Executive Career Blueprint', 'Lock in systems, positioning, and unstoppable momentum', 'Day 30 achieved! What 3 career habits from this month are now non-negotiable parts of your routine?', 'Write your ongoing Friday 15-minute review ritual: wins logged, priorities set, energy checked.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f' AND day_number = 30);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '903821c0-ec3f-4100-b23c-90734db65f21', 1, 'Arriving In The Present', 'Notice attention wandering without self-judgment', 'Welcome to Day 1 of Daily Mindfulness Practice. Right at this moment, how fast is your mind jumping between tomorrow and yesterday?', 'Take 3 uninterrupted minutes focusing strictly on the sensation of air moving in and out.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '903821c0-ec3f-4100-b23c-90734db65f21')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '903821c0-ec3f-4100-b23c-90734db65f21' AND day_number = 1);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '903821c0-ec3f-4100-b23c-90734db65f21', 2, 'Breath As Anchor', 'Return gently whenever distraction pulls focus', 'Each time you notice your mind drifted and bring it back, that IS the mental rep. What kept hijacking your attention today?', 'Set a 4-minute timer, count exhales 1 to 10, and restart calmly whenever thoughts wander.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '903821c0-ec3f-4100-b23c-90734db65f21')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '903821c0-ec3f-4100-b23c-90734db65f21' AND day_number = 2);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '903821c0-ec3f-4100-b23c-90734db65f21', 3, 'Sounds & Space', 'Listen openly without labeling things good or bad', 'Close your eyes for a few seconds right now: what is the farthest sound you hear, and the closest sound?', 'Sit quietly for 3 minutes letting ambient sounds arrive and fade like background waves.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '903821c0-ec3f-4100-b23c-90734db65f21')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '903821c0-ec3f-4100-b23c-90734db65f21' AND day_number = 3);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '903821c0-ec3f-4100-b23c-90734db65f21', 4, 'Mindful Eating & Movement', 'Break autopilot in one daily routine', 'What routine thing did you do on total autopilot today without tasting or feeling it?', 'Choose one daily ritual — drinking tea, walking stairs, washing hands — and feel every physical sensation.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '903821c0-ec3f-4100-b23c-90734db65f21')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '903821c0-ec3f-4100-b23c-90734db65f21' AND day_number = 4);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '903821c0-ec3f-4100-b23c-90734db65f21', 5, 'Observing Thoughts Like Weather', 'Watch worries pass without climbing inside every one', 'What recurring thought feels sticky right now? Imagine placing it on a passing leaf in a stream.', 'Practice labeling thoughts silently for 3 minutes simply as "planning", "worrying", or "remembering".'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '903821c0-ec3f-4100-b23c-90734db65f21')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '903821c0-ec3f-4100-b23c-90734db65f21' AND day_number = 5);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '903821c0-ec3f-4100-b23c-90734db65f21', 6, 'Body-Up Relaxation', 'Soften hidden tension stored in brow, jaw, and shoulders', 'Quick check: drop your tongue from the roof of your mouth, relax your brow, and lower your shoulders. Feel the contrast?', 'Spend 4 minutes scanning slowly from forehead to toes, loosening each tense area on an exhale.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '903821c0-ec3f-4100-b23c-90734db65f21')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '903821c0-ec3f-4100-b23c-90734db65f21' AND day_number = 6);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT '903821c0-ec3f-4100-b23c-90734db65f21', 7, 'Carrying Stillness Into Noise', 'Integrate calm micro-pauses into busy schedules', 'Day 7! How has taking a few mindful minutes changed the pace of your reactions this week?', 'Set two tiny daily triggers (e.g., before unlocking your phone in the morning) for 2 slow mindful breaths.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = '903821c0-ec3f-4100-b23c-90734db65f21')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = '903821c0-ec3f-4100-b23c-90734db65f21' AND day_number = 7);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'a756507b-e4e8-4371-b7c9-a6bd46243178', 1, 'Honest Relationship Inventory', 'Look clearly at patterns shaping closeness and hurt', 'Welcome to Day 1 of Relationship Healing. What recurring pattern in a close bond — family, romantic, or friendship — weighs on you most right now?', 'Name one relationship you want to heal or clarify, and capture how you truly feel in 3 honest lines.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'a756507b-e4e8-4371-b7c9-a6bd46243178')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'a756507b-e4e8-4371-b7c9-a6bd46243178' AND day_number = 1);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'a756507b-e4e8-4371-b7c9-a6bd46243178', 2, 'Attachment & Safety Signals', 'Notice when you chase closeness vs. pull back into walls', 'Under stress or distance, do you tend to over-explain and pursue, or shut down and act fine?', 'Reflect on one recent conflict and spot which protective habit took over the wheel.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'a756507b-e4e8-4371-b7c9-a6bd46243178')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'a756507b-e4e8-4371-b7c9-a6bd46243178' AND day_number = 2);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'a756507b-e4e8-4371-b7c9-a6bd46243178', 3, 'Separating Story From Reality', 'Challenge painful assumptions before acting on them', 'When someone pulls away or misses something important, what painful story does your mind write right away?', 'Write the raw fear-story, then write one alternative explanation rooted strictly in facts.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'a756507b-e4e8-4371-b7c9-a6bd46243178')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'a756507b-e4e8-4371-b7c9-a6bd46243178' AND day_number = 3);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'a756507b-e4e8-4371-b7c9-a6bd46243178', 4, 'Grieving Unmet Expectations', 'Acknowledge hurt honestly without turning bitter', 'Part of healing is admitting what hurt instead of minimizing it ("it wasn’t a big deal"). What deserved acknowledgment?', 'Write one compassionate paragraph validating what younger or past-you needed and missed.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'a756507b-e4e8-4371-b7c9-a6bd46243178')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'a756507b-e4e8-4371-b7c9-a6bd46243178' AND day_number = 4);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'a756507b-e4e8-4371-b7c9-a6bd46243178', 5, 'Holding Standards Without Walls', 'Tell the difference between healthy boundaries and punishment', 'Are your boundaries protecting your wellbeing, or occasionally keeping good connection locked out out of fear?', 'Check one boundary you hold: does it invite honesty, or shut people out prematurely?'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'a756507b-e4e8-4371-b7c9-a6bd46243178')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'a756507b-e4e8-4371-b7c9-a6bd46243178' AND day_number = 5);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'a756507b-e4e8-4371-b7c9-a6bd46243178', 6, 'Listening Past Defensiveness', 'Stay curious during difficult honesty', 'Think of a hard conversation you have been dodging. What are you most afraid the other person might say?', 'Write down how you can ask an open question without attacking or retreating.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'a756507b-e4e8-4371-b7c9-a6bd46243178')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'a756507b-e4e8-4371-b7c9-a6bd46243178' AND day_number = 6);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'a756507b-e4e8-4371-b7c9-a6bd46243178', 7, 'Midpoint Grounding', 'Celebrate clarity and self-respect gained in Week 1', 'One week complete! How has examining your patterns changed how you view yourself in relationships?', 'Write 2 non-negotiable qualities of healthy connection you refuse to compromise again.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'a756507b-e4e8-4371-b7c9-a6bd46243178')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'a756507b-e4e8-4371-b7c9-a6bd46243178' AND day_number = 7);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'a756507b-e4e8-4371-b7c9-a6bd46243178', 8, 'Clean Accountability', 'Own your share clearly without carrying everyone else’s', 'Look at a past rupture with fairness: what was honestly 100% yours to learn, and what belonged strictly to them?', 'Divide one situation cleanly into two columns: "My part" and "Not mine to fix".'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'a756507b-e4e8-4371-b7c9-a6bd46243178')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'a756507b-e4e8-4371-b7c9-a6bd46243178' AND day_number = 8);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'a756507b-e4e8-4371-b7c9-a6bd46243178', 9, 'Apology & Forgiveness Nuance', 'Know when reconciliation fits and when quiet release fits', 'Forgiving or releasing resentment is often about freeing your own shoulders — even without forgetting boundaries. What feels ready to soften?', 'Notice whether a bond needs direct repair conversation or peaceful internal closure.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'a756507b-e4e8-4371-b7c9-a6bd46243178')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'a756507b-e4e8-4371-b7c9-a6bd46243178' AND day_number = 9);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'a756507b-e4e8-4371-b7c9-a6bd46243178', 10, 'Speaking Need Without Shame', 'Ask for closeness, reassurance, or space plainly', 'Why does needing support or reassurance sometimes feel embarrassing to admit directly?', 'Practice framing a need warmly: "It helps me feel steady when we..." instead of testing someone silently.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'a756507b-e4e8-4371-b7c9-a6bd46243178')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'a756507b-e4e8-4371-b7c9-a6bd46243178' AND day_number = 10);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'a756507b-e4e8-4371-b7c9-a6bd46243178', 11, 'Spotting Green Flags', 'Teach your nervous system to trust calm consistency', 'Have you ever confused emotional intensity or unpredictability for chemistry while overlooking steady kindness?', 'List 4 "green flags" — like consistency, repair after conflict, and respect for your no.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'a756507b-e4e8-4371-b7c9-a6bd46243178')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'a756507b-e4e8-4371-b7c9-a6bd46243178' AND day_number = 11);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'a756507b-e4e8-4371-b7c9-a6bd46243178', 12, 'Rebuilding Self-Connection First', 'Stop outsourcing all emotional safety to one person', 'How do you feel when you anchor your daily joy across hobbies, friends, and solo rest — not just one bond?', 'Plan one solo or friend activity this week that genuinely fills your own cup.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'a756507b-e4e8-4371-b7c9-a6bd46243178')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'a756507b-e4e8-4371-b7c9-a6bd46243178' AND day_number = 12);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'a756507b-e4e8-4371-b7c9-a6bd46243178', 13, 'Crafting The Repair Or Closure Note', 'Prepare clear, honest communication on your terms', 'If there is something unsaid that needs clear air — whether sent or unsent — what is the core truth at its heart?', 'Draft an unsent (or ready-to-send) honest 5-sentence message in a calm, respectful tone.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'a756507b-e4e8-4371-b7c9-a6bd46243178')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'a756507b-e4e8-4371-b7c9-a6bd46243178' AND day_number = 13);
INSERT INTO program_days (program_id, day_number, title, goal, initial_prompt, exercise_instructions)
SELECT 'a756507b-e4e8-4371-b7c9-a6bd46243178', 14, 'Moving Forward Open & Wise', 'Carry openness balanced with clear boundaries', 'Day 14 complete! How ready do you feel now to build safer, more honest connections going forward?', 'Write your 3-line relationship pledge covering honesty, self-respect, and calm communication.'
WHERE EXISTS (SELECT 1 FROM life_coach_programs WHERE id = 'a756507b-e4e8-4371-b7c9-a6bd46243178')
  AND NOT EXISTS (SELECT 1 FROM program_days WHERE program_id = 'a756507b-e4e8-4371-b7c9-a6bd46243178' AND day_number = 14);

COMMIT;
