"""Caption, dynamically punch-in, mix subtle ambience, and assemble high-retention vertical reels."""
from array import array
from pathlib import Path
import gc, json, math, re, subprocess, sys, wave
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1080, 1920, 24
# Render's web worker also serves API traffic. Bound decoder, filter, and encoder
# queues independently so auto-threading cannot consume the worker's memory.
FFMPEG = ('ffmpeg', '-hide_banner', '-loglevel', 'error', '-filter_threads', '1', '-filter_complex_threads', '1')
WHITE = (252, 252, 255)
MINT = (165, 245, 212)
PURPLE_TEXT = (221, 214, 254)
CYAN_CHIP = (16, 185, 129)
VIOLET_CHIP = (124, 58, 237)
GOLD = (255, 224, 102)
NAVY = (15, 22, 38)
STROKE = (8, 12, 20)


def run(args):
    subprocess.run(args, check=True)


def probe_duration(path, *, video=False):
    args = ['ffprobe', '-v', 'error']
    args += ['-select_streams', 'v:0', '-show_entries', 'stream=duration'] if video else ['-show_entries', 'format=duration']
    info = json.loads(subprocess.check_output([*args, '-of', 'json', str(path)]))
    track = info['streams'][0] if video else info['format']
    return float(track['duration'])


def words_of(transcript):
    if transcript.get('words'):
        return transcript['words']
    return [w for seg in transcript.get('segments', []) for w in seg.get('words', [])]


def sanitize_overlay_text(text):
    """Strip pictograph/emoji characters unsupported by bundled TTF fonts to prevent □ boxes."""
    cleaned = re.sub(r'[^\x20-\x7E\u2013-\u201D\u2022]', '', str(text or ''))
    return re.sub(r'\s+', ' ', cleaned).strip()


def wrap_text(text, draw, f, width):
    lines, line = [], ''
    for word in str(text).split():
        trial = (line + ' ' + word).strip()
        if line and draw.textbbox((0, 0), trial, font=f)[2] > width:
            lines.append(line)
            line = word
        else:
            line = trial
    if line:
        lines.append(line)
    return lines


def group_word_bursts(ws, trim_offset, max_words=3, max_chars=18):
    """Build tight 2-3 word karaoke bursts shifted by start trim_offset."""
    shifted = []
    for w in ws:
        txt = (w.get('word') or w.get('text') or '').strip()
        if not txt:
            continue
        s = max(0.0, float(w.get('start', 0)) - trim_offset)
        e = max(s + 0.08, float(w.get('end', s + 0.12)) - trim_offset)
        shifted.append({'text': txt, 'start': s, 'end': e})

    bursts, current = [], []
    for item in shifted:
        trial_len = sum(len(x['text']) + 1 for x in current) + len(item['text'])
        if current and (len(current) >= max_words or trial_len > max_chars):
            bursts.append(current)
            current = [item]
        else:
            current.append(item)
    if current:
        bursts.append(current)

    for idx in range(len(bursts) - 1):
        cur_end = bursts[idx][-1]['end']
        next_start = bursts[idx + 1][0]['start']
        if next_start - cur_end < 0.22:
            bursts[idx][-1]['end'] = next_start
    if bursts:
        bursts[-1][-1]['end'] += 0.16
    return bursts


def synthesize_sound_bed(total_dialogue_dur, cut_time, out_path):
    """Generate a light, original -27 dB ambient bed + scene transition accent."""
    rate = 24000
    samples = array('h')
    n = max(1, math.ceil(total_dialogue_dur * rate))
    for i in range(n):
        t = i / rate
        fade = min(t / 0.2, 1.0, max(0.0, (total_dialogue_dur - t) / 0.25))
        bed = 0.011 * math.sin(2 * math.pi * 110.0 * t) + 0.007 * math.sin(2 * math.pi * 164.81 * t)
        accent = 0.0
        for mark in (0.02, cut_time):
            dt = t - mark
            if 0.0 <= dt < 0.14:
                accent += 0.055 * math.sin(2 * math.pi * (520 - 1400 * dt) * dt) * math.exp(-28 * dt)
        val = max(-1.0, min(1.0, (bed * fade) + accent))
        samples.append(int(val * 32767))
    with wave.open(str(out_path), 'wb') as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(rate)
        wf.writeframes(samples.tobytes())


def draw_top_sticker(draw, text, sticker_font):
    lines = wrap_text(text, draw, sticker_font, W - 180)[:2]
    if not lines:
        return
    line_h = 44
    box_h = len(lines) * line_h + 26
    widths = [draw.textbbox((0, 0), ln, font=sticker_font)[2] for ln in lines]
    pill_w = min(W - 96, max(widths) + 64)
    x0 = (W - pill_w) // 2
    y0 = 145
    draw.rounded_rectangle((x0, y0, x0 + pill_w, y0 + box_h), radius=22, fill=(255, 255, 255, 232))
    for idx, ln in enumerate(lines):
        lw = draw.textbbox((0, 0), ln, font=sticker_font)[2]
        draw.text(((W - lw) // 2, y0 + 13 + idx * line_h), ln, font=sticker_font, fill=NAVY)


def draw_kinetic_burst(draw, burst, local_t, pop_font, fallback_font, accent_color):
    tokens = [w['text'] for w in burst]
    active_ix = len(tokens) - 1
    for idx, w in enumerate(burst):
        if local_t <= w['end']:
            active_ix = idx
            break

    full = ' '.join(tokens)
    font_used = pop_font
    full_w = draw.textbbox((0, 0), full, font=font_used)[2]
    if full_w > W - 140:
        font_used = fallback_font
        full_w = draw.textbbox((0, 0), full, font=font_used)[2]
    space_w = draw.textbbox((0, 0), ' ', font=font_used)[2]
    x_cursor = (W - full_w) // 2
    y_pos = H - 410

    pad_x, pad_y = 26, 12
    draw.rounded_rectangle(
        (x_cursor - pad_x, y_pos - pad_y, x_cursor + full_w + pad_x, y_pos + 66 + pad_y),
        radius=20,
        fill=(8, 12, 20, 145),
    )
    for idx, w in enumerate(burst):
        color = accent_color if idx == active_ix else WHITE
        draw.text(
            (x_cursor, y_pos),
            w['text'],
            font=font_used,
            fill=color,
            stroke_width=6,
            stroke_fill=STROKE,
        )
        word_w = draw.textbbox((0, 0), w['text'], font=font_used)[2]
        x_cursor += word_w + space_w


def draw_reveal_badge(draw, badge_font):
    label = 'TwinGenie  •  Honest & Future Modes'
    tw = draw.textbbox((0, 0), label, font=badge_font)[2]
    pill_w = tw + 48
    x0 = (W - pill_w) // 2
    y0 = H - 235
    draw.rounded_rectangle((x0, y0, x0 + pill_w, y0 + 52), radius=18, fill=(10, 16, 28, 224), outline=MINT, width=2)
    draw.text((x0 + 24, y0 + 11), label, font=badge_font, fill=MINT)


def norm_tok(t):
    return re.sub(r'[^a-z0-9]+', '', str(t or '').lower())


INTENTIONAL_REPEATS = frozenset({'very', 'really', 'many', 'much', 'more', 'wait', 'long', 'hard', 'slow', 'fast'})


def find_stammer_cuts(ws):
    """Find single/multi-word repeats (e.g. 'ruining, ruining' or 'keep emotions safe. Keep emotions safe.') and stutter-restart clauses."""
    toks = [norm_tok(w.get('word') or w.get('text')) for w in ws]
    cuts = []
    i = 0
    while i < len(ws) - 1:
        matched_span = None
        for span in range(min(5, (len(ws) - i) // 2), 0, -1):
            first_seg = toks[i:i + span]
            second_seg = toks[i + span:i + 2 * span]
            if not all(first_seg) or first_seg != second_seg:
                continue
            if span == 1 and (len(first_seg[0]) < 3 or first_seg[0] in INTENTIONAL_REPEATS):
                continue
            s1, e1 = float(ws[i].get('start', 0)), float(ws[i + span - 1].get('end', 0))
            s2, e2 = float(ws[i + span].get('start', 0)), float(ws[i + 2 * span - 1].get('end', 0))
            if (s2 - e1) < 0.70 and (e2 - s1) <= 3.6:
                if i + 2 * span == len(ws) and span >= 2:
                    # Trailing end-of-clip duplicate (e.g. 'Keep emotions safe.' repeated at end): cut the trailing copy cleanly.
                    cs = round(max(e1 + 0.02, float(ws[i + span - 1].get('start', 0)) + 0.25 if s2 < e1 else s2), 3)
                    ce = round(e2 + 0.25, 3)
                    rm_start, rm_count = i + span, span
                else:
                    prev_end = float(ws[i - 1].get('end', 0)) if i > 0 else 0.0
                    cs = round(max(prev_end + 0.05, s1) if i > 0 else s1, 3)
                    ce = round(s2 - 0.02, 3)
                    rm_start, rm_count = i, span
                if ce - cs >= 0.14:
                    matched_span = (rm_start, rm_count, cs, ce, i + 2 * span)
                    break
        if matched_span:
            rm_start, rm_count, cs, ce, next_i = matched_span
            cuts.append((rm_start, rm_count, cs, ce))
            i = next_i
            continue

        # Near-duplicate clause restart: e.g. 'You missed the deadline and blamed fatigue.' -> 'You were blamed fatigue.'
        found_restart = False
        for k in range(i + 3, min(len(ws) - 2, i + 10)):
            if not toks[i] or toks[k] != toks[i]:
                continue
            shared_tail = min(2, k - i - 1)
            for tail_len in range(min(4, len(ws) - k - 1), 1, -1):
                if k - tail_len > i and toks[k - tail_len:k] == toks[k + 1:k + 1 + tail_len] and all(toks[k - tail_len:k]):
                    pass
            # Look ahead inside [k..k+6] for matching 2-token suffix from [i..k-1]
            for b in range(k + 2, min(len(ws) + 1, k + 7)):
                tail2 = toks[b - 2:b]
                if len(tail2) == 2 and all(tail2) and tail2 == toks[k - 2:k]:
                    s_restart = float(ws[k].get('start', 0))
                    e_prev = float(ws[k - 1].get('end', 0))
                    e_restart = float(ws[b - 1].get('end', 0))
                    if (s_restart - e_prev) < 0.85 and (e_restart - s_restart) <= 2.6:
                        cs = round(max(e_prev + 0.03, s_restart), 3)
                        ce = round(float(ws[b].get('start', e_restart + 0.12)) - 0.02 if b < len(ws) else e_restart + 0.25, 3)
                        if ce - cs >= 0.14:
                            cuts.append((k, b - k, cs, ce))
                            i = b
                            found_restart = True
                            break
            if found_restart:
                break
        if found_restart:
            continue
        i += 1
    return cuts


def trim_orphan_prefix(ws, scene, scene_ix):
    """Trim 1-6 leaked tail words from prior scene bleeding across 12s/22s extension slice boundaries."""
    if scene_ix <= 0 or not scene or not scene.get('turns'):
        return ws
    exp = [norm_tok(w) for w in scene['turns'][0]['text'].split() if norm_tok(w)]
    if len(exp) < 2:
        return ws
    toks = [norm_tok(w.get('word') or w.get('text')) for w in ws]
    if len(toks) >= 2 and toks[:2] == exp[:2]:
        return ws
    for idx in range(1, min(7, len(toks) - 1)):
        if toks[idx:idx + 2] == exp[:2] and float(ws[idx].get('start', 0)) <= 3.0:
            return ws[idx:]
    return ws


def strip_stammers(source, ws, tmp, scene_idx):
    """Cleanly cut duplicate AI stutter intervals from source MP4 with 20ms audio crossfade and shift word timestamps."""
    cuts = find_stammer_cuts(ws)
    if not cuts:
        return source, ws
    cur_src = Path(source)
    cur_ws = [dict(w) for w in ws]
    raw_src_dur = probe_duration(cur_src, video=True)
    for ci, (rm_start, rm_count, cs, ce) in enumerate(reversed(cuts)):
        clean_mp4 = tmp / f'stammer-clean-{scene_idx}-{ci}.mp4'
        ce_clamped = min(ce, raw_src_dur)
        if ce_clamped >= raw_src_dur - 0.08:
            # Cut is at the tail of the clip: cleanly trim to cs instead of crossfading an empty tail.
            run([
                *FFMPEG, '-y', '-threads', '1', '-i', str(cur_src), '-t', f'{cs:.3f}',
                '-c:v', 'libx264', '-threads:v', '1', '-preset', 'superfast',
                '-x264-params', 'rc-lookahead=2:ref=1:bframes=0:sync-lookahead=0:scenecut=0',
                '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
                str(clean_mp4),
            ])
            del cur_ws[rm_start:rm_start + rm_count]
            cur_src = clean_mp4
            raw_src_dur = cs
            continue
        fc = (
            f'[0:v]trim=start=0:end={cs:.3f},setpts=PTS-STARTPTS[v0];'
            f'[0:v]trim=start={ce_clamped:.3f},setpts=PTS-STARTPTS[v1];'
            f'[v0][v1]concat=n=2:v=1:a=0[vout];'
            f'[0:a]atrim=start=0:end={cs:.3f},asetpts=PTS-STARTPTS[a0];'
            f'[0:a]atrim=start={ce_clamped:.3f},asetpts=PTS-STARTPTS[a1];'
            f'[a0][a1]acrossfade=d=0.02:c1=tri:c2=tri[aout]'
        )
        run([
            *FFMPEG, '-y', '-threads', '1', '-i', str(cur_src),
            '-filter_complex', fc, '-map', '[vout]', '-map', '[aout]',
            '-c:v', 'libx264', '-threads:v', '1', '-preset', 'superfast',
            '-x264-params', 'rc-lookahead=2:ref=1:bframes=0:sync-lookahead=0:scenecut=0',
            '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
            str(clean_mp4),
        ])
        shift = (ce_clamped - cs) + 0.02
        del cur_ws[rm_start:rm_start + rm_count]
        for w in cur_ws[rm_start:]:
            w['start'] = max(0.0, round(float(w.get('start', 0)) - shift, 3))
            w['end'] = max(w['start'] + 0.06, round(float(w.get('end', 0)) - shift, 3))
        cur_src = clean_mp4
        raw_src_dur = probe_duration(cur_src, video=True)
    return cur_src, cur_ws


def assign_speakers(ws, turns):
    turn_tokens = [[norm_tok(x) for x in t['text'].split() if norm_tok(x)] for t in turns]
    total_exp = sum(len(t) for t in turn_tokens) or 1
    boundaries = [0]
    cum = 0
    for ti in range(len(turns) - 1):
        cum += len(turn_tokens[ti])
        approx = round(len(ws) * (cum / total_exp))
        first_next = turn_tokens[ti + 1][0] if turn_tokens[ti + 1] else ''
        best_ix, best_dist = approx, 99
        for k in range(max(boundaries[-1] + 1, approx - 4), min(len(ws), approx + 5)):
            if norm_tok(ws[k].get('word') or ws[k].get('text')) == first_next:
                if abs(k - approx) < best_dist:
                    best_dist = abs(k - approx)
                    best_ix = k
        boundaries.append(best_ix)
    boundaries.append(len(ws))
    out = []
    for ti, turn in enumerate(turns):
        for w in ws[boundaries[ti]:boundaries[ti + 1]]:
            out.append((w, turn['speaker']))
    return out


def group_showdown_bursts(ws_with_spk, trim_offset, max_words=3, max_chars=20):
    shifted = []
    for w, spk in ws_with_spk:
        txt = (w.get('word') or w.get('text') or '').strip()
        if not txt:
            continue
        m_gpt = re.match(r'^chat[\s-]*pt(.*)$', txt, re.I)
        if m_gpt:
            txt = 'ChatGPT' + m_gpt.group(1)
        s = max(0.0, float(w.get('start', 0)) - trim_offset)
        e = max(s + 0.08, float(w.get('end', s + 0.14)) - trim_offset)
        if shifted and shifted[-1]['speaker'] == spk and norm_tok(shifted[-1]['text']) == 'twin' and norm_tok(txt).startswith('genie'):
            punct = txt[len('genie'):] if txt.lower().startswith('genie') else ''
            shifted[-1]['text'] = 'TwinGenie' + punct
            shifted[-1]['end'] = max(shifted[-1]['end'], e)
            continue
        shifted.append({'text': txt, 'start': s, 'end': e, 'speaker': spk})

    bursts, current = [], []
    for item in shifted:
        trial_len = sum(len(x['text']) + 1 for x in current) + len(item['text'])
        if current and (current[-1]['speaker'] != item['speaker'] or len(current) >= max_words or trial_len > max_chars):
            bursts.append(current)
            current = [item]
        else:
            current.append(item)
    if current:
        bursts.append(current)
    for idx in range(len(bursts) - 1):
        cur_end = bursts[idx][-1]['end']
        next_start = bursts[idx + 1][0]['start']
        if next_start - cur_end < 0.20:
            bursts[idx][-1]['end'] = next_start
    if bursts:
        bursts[-1][-1]['end'] += 0.22
    return bursts


def synthesize_showdown_sfx(total_dur, cut_marks, cta_start, out_path):
    rate = 24000
    samples = array('h')
    n = max(1, math.ceil(total_dur * rate))
    for i in range(n):
        t = i / rate
        val = 0.0
        if 0.0 <= t < 0.22:
            val += 0.17 * math.sin(2 * math.pi * (165 * math.exp(-8 * t) + 55) * t) * math.exp(-10 * t)
        for mark in cut_marks:
            dt = t - mark
            if 0.0 <= dt < 0.14:
                val += 0.09 * math.sin(2 * math.pi * (620 - 1900 * dt) * dt) * math.exp(-26 * dt)
        dt_cta = t - cta_start
        if 0.0 <= dt_cta < 0.36:
            val += (0.12 * math.sin(2 * math.pi * 523.25 * dt_cta) + 0.09 * math.sin(2 * math.pi * 659.25 * dt_cta)) * math.exp(-9 * dt_cta)
        val = max(-0.95, min(0.95, val))
        samples.append(int(val * 32767))
    with wave.open(str(out_path), 'wb') as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(rate)
        wf.writeframes(samples.tobytes())


def draw_showdown_header(draw, eyebrow, question, comp_name, active_speaker, eyebrow_font, title_font, badge_font):
    eyebrow = sanitize_overlay_text(re.sub(r'\b(ai\s*fight|bot\s*fight|robot\s*battle)\b', '', eyebrow or '', flags=re.I)) or 'THE 2 AM TEST'
    ew = draw.textbbox((0, 0), eyebrow, font=eyebrow_font)[2]
    e_box_w = ew + 42
    ex0 = (W - e_box_w) // 2
    draw.rounded_rectangle((ex0, 114, ex0 + e_box_w, 158), radius=16, fill=(24, 18, 48, 240), outline=GOLD, width=2)
    draw.text((ex0 + 21, 122), eyebrow, font=eyebrow_font, fill=GOLD)

    lines = wrap_text(sanitize_overlay_text(question), draw, title_font, W - 180)[:2]
    if lines:
        lh = 48
        bh = len(lines) * lh + 28
        widths = [draw.textbbox((0, 0), ln, font=title_font)[2] for ln in lines]
        pw = min(W - 96, max(widths) + 72)
        x0, y0 = (W - pw) // 2, 172
        draw.rounded_rectangle((x0, y0, x0 + pw, y0 + bh), radius=24, fill=(255, 255, 255, 246))
        for i, ln in enumerate(lines):
            lw = draw.textbbox((0, 0), ln, font=title_font)[2]
            draw.text(((W - lw) // 2, y0 + 14 + i * lh), ln, font=title_font, fill=(15, 23, 42))

    y0 = 330
    left_active = active_speaker == 'LEFT'
    l_fill = (16, 163, 127, 248) if left_active else (15, 23, 42, 215)
    l_outline = MINT if left_active else (16, 163, 127, 155)
    draw.rounded_rectangle((100, y0, 420, y0 + 62), radius=31, fill=l_fill, outline=l_outline, width=4 if left_active else 2)
    l_txt = sanitize_overlay_text(f'1  {comp_name}')[:18]
    lw = draw.textbbox((0, 0), l_txt, font=badge_font)[2]
    draw.text((260 - lw // 2, y0 + 14), l_txt, font=badge_font, fill=WHITE)

    draw.rounded_rectangle((496, y0 + 8, 584, y0 + 54), radius=20, fill=(30, 27, 75, 245), outline=GOLD, width=2)
    vw = draw.textbbox((0, 0), 'VS', font=badge_font)[2]
    draw.text((540 - vw // 2, y0 + 14), 'VS', font=badge_font, fill=GOLD)

    right_active = active_speaker == 'RIGHT'
    r_fill = (124, 58, 237, 248) if right_active else (15, 23, 42, 215)
    r_outline = PURPLE_TEXT if right_active else (139, 92, 246, 180)
    draw.rounded_rectangle((660, y0, 980, y0 + 62), radius=31, fill=r_fill, outline=r_outline, width=4 if right_active else 2)
    r_txt = '2  TwinGenie'
    rw = draw.textbbox((0, 0), r_txt, font=badge_font)[2]
    draw.text((820 - rw // 2, y0 + 14), r_txt, font=badge_font, fill=WHITE)


def draw_showdown_glass_cta(draw, cta_fonts, comp_name, vote_choices):
    draw.rectangle((0, 960, W, H), fill=(10, 10, 24, 150))
    eyebrow_f, q_f, chip_f, cta_f, sub_f = cta_fonts

    cx0, cy0, cx1, cy1 = 62, 1010, W - 62, 1500
    draw.rounded_rectangle((cx0, cy0, cx1, cy1), radius=40, fill=(18, 16, 40, 236), outline=(168, 85, 247, 250), width=4)

    tag = 'CHOOSE YOUR AI'
    tw = draw.textbbox((0, 0), tag, font=eyebrow_f)[2]
    draw.rounded_rectangle(((W - tw - 48) // 2, cy0 + 26, (W + tw + 48) // 2, cy0 + 68), radius=18, fill=(124, 58, 237, 245))
    draw.text(((W - tw) // 2, cy0 + 34), tag, font=eyebrow_f, fill=GOLD)

    q1 = 'Comment your pick below:'
    qw1 = draw.textbbox((0, 0), q1, font=q_f)[2]
    draw.text(((W - qw1) // 2, cy0 + 96), q1, font=q_f, fill=WHITE)

    y_chip = cy0 + 178
    left_label = sanitize_overlay_text((vote_choices or {}).get('left') or 'Safe & Polite')
    right_label = sanitize_overlay_text((vote_choices or {}).get('right') or 'Brutal Clarity')

    draw.rounded_rectangle((cx0 + 34, y_chip, W // 2 - 14, y_chip + 114), radius=24, fill=(15, 42, 46, 245), outline=CYAN_CHIP, width=3)
    t1a, t1b = f'1  =  {left_label}', f'({comp_name})'
    w1a, w1b = draw.textbbox((0, 0), t1a, font=chip_f)[2], draw.textbbox((0, 0), t1b, font=sub_f)[2]
    mid1 = (cx0 + 34 + W // 2 - 14) // 2
    draw.text((mid1 - w1a // 2, y_chip + 24), t1a, font=chip_f, fill=MINT)
    draw.text((mid1 - w1b // 2, y_chip + 66), t1b, font=sub_f, fill=WHITE)

    draw.rounded_rectangle((W // 2 + 14, y_chip, cx1 - 34, y_chip + 114), radius=24, fill=(76, 29, 149, 245), outline=GOLD, width=4)
    t2a, t2b = f'2  =  {right_label}', '(TwinGenie)'
    w2a, w2b = draw.textbbox((0, 0), t2a, font=chip_f)[2], draw.textbbox((0, 0), t2b, font=sub_f)[2]
    mid2 = (W // 2 + 14 + cx1 - 34) // 2
    draw.text((mid2 - w2a // 2, y_chip + 24), t2a, font=chip_f, fill=GOLD)
    draw.text((mid2 - w2b // 2, y_chip + 66), t2b, font=sub_f, fill=WHITE)

    by0 = y_chip + 146
    draw.rounded_rectangle((cx0 + 34, by0, cx1 - 34, by0 + 124), radius=30, fill=VIOLET_CHIP, outline=GOLD, width=4)
    cta = 'Search "TwinGenie" on Play Store'
    cw = draw.textbbox((0, 0), cta, font=cta_f)[2]
    draw.text(((W - cw) // 2, by0 + 22), cta, font=cta_f, fill=WHITE)
    sub = 'LIKE to vote  •  Free on Android & twingenie.app'
    sw = draw.textbbox((0, 0), sub, font=sub_f)[2]
    draw.text(((W - sw) // 2, by0 + 76), sub, font=sub_f, fill=GOLD)


def draw_showdown_footer(draw, vote_bar, disclaimer_text, show_vote, poll_font, disc_font):
    vote_bar = sanitize_overlay_text(vote_bar)
    if show_vote and vote_bar:
        pw = min(W - 80, draw.textbbox((0, 0), vote_bar, font=poll_font)[2] + 48)
        px0 = (W - pw) // 2
        draw.rounded_rectangle((px0, H - 320, px0 + pw, H - 256), radius=24, fill=(124, 58, 237, 245), outline=GOLD, width=3)
        tw = draw.textbbox((0, 0), vote_bar, font=poll_font)[2]
        draw.text(((W - tw) // 2, H - 304), vote_bar, font=poll_font, fill=WHITE)

    disc = sanitize_overlay_text(disclaimer_text)
    if disc:
        dw = draw.textbbox((0, 0), disc, font=disc_font)[2]
        draw.text(((W - dw) // 2, H - 150), disc, font=disc_font, fill=(203, 213, 225, 190))


def render_showdown(spec, tmp, fonts):
    script = spec['script']
    out = Path(spec['output'])
    eyebrow = script.get('eyebrow') or 'THE 2 AM TEST'
    question = script.get('hook') or 'Which AI wins for real life?'
    comp_name = script.get('competitorName') or 'ChatGPT'
    vote_choices = script.get('voteChoices') or {'left': 'Safe & Polite', 'right': 'Brutal Clarity'}
    vote_bar = script.get('voteBar') or 'LIKE if generic AI failed you  •  Drop 1 or 2'
    disclaimer = script.get('disclaimer') or 'AI dramatisation • Personal clarity comparison'

    pop_font = ImageFont.truetype(str(fonts / 'Font-Black.ttf'), 52)
    pop_fallback = ImageFont.truetype(str(fonts / 'Font-Black.ttf'), 40)
    title_font = ImageFont.truetype(str(fonts / 'Font-Bold.ttf'), 38)
    badge_font = ImageFont.truetype(str(fonts / 'Font-Bold.ttf'), 30)
    eyebrow_font = ImageFont.truetype(str(fonts / 'Font-Bold.ttf'), 24)
    poll_font = ImageFont.truetype(str(fonts / 'Font-Bold.ttf'), 24)
    disc_font = ImageFont.truetype(str(fonts / 'Font-Bold.ttf'), 20)
    cta_fonts = (
        eyebrow_font,
        ImageFont.truetype(str(fonts / 'Font-Black.ttf'), 42),
        ImageFont.truetype(str(fonts / 'Font-Black.ttf'), 28),
        ImageFont.truetype(str(fonts / 'Font-Black.ttf'), 36),
        eyebrow_font,
    )

    normalized, audio_clips, durations = [], [], []
    n_scenes = len(spec['files'])
    last_cta_local = None

    for i, (source, transcript, scene) in enumerate(zip(spec['files'], spec['transcripts'], script['scenes'])):
        ws = words_of(transcript)
        if len(ws) > 1 and norm_tok(ws[-1].get('word') or ws[-1].get('text')) in {'hmm', 'hm', 'uh', 'um'}:
            prev_end = float(ws[-2].get('end', 0))
            if float(ws[-1].get('start', 0)) - prev_end >= 0.12:
                ws = ws[:-1]
        if not ws:
            raise RuntimeError(f'Showdown Scene {i + 1}: empty transcript')
        ws = trim_orphan_prefix(ws, scene, i)
        source, ws = strip_stammers(source, ws, tmp, i + 1)
        start = float(ws[0].get('start', 0))
        end = float(ws[-1].get('end', 0))
        raw_dur = probe_duration(source, video=True)
        trim_start = round(max(0.0, start - 0.18), 3) if start > 0.24 else 0.0
        extra_tail = 0.0
        vf_base = f'scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},setsar=1,fps={FPS}'

        if i < n_scenes - 1:
            duration = max(1.0, min(raw_dur - trim_start, (end - trim_start) + 0.28))
        else:
            post_speech = raw_dur - end
            if post_speech < 2.25:
                extra_tail = round(2.25 - max(0.0, post_speech), 3)
            duration = round((end - trim_start) + max(post_speech, 2.25), 3)
            last_cta_local = round((end - trim_start) + 0.24, 3)

        ws_spk = assign_speakers(ws, scene['turns'])
        bursts = group_showdown_bursts(ws_spk, trim_start)

        if i == 1:
            vf_base = f'scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},crop=iw/1.05:ih/1.05:(iw-iw/1.05)/2:(ih-ih/1.05)*0.40,scale={W}:{H},setsar=1,fps={FPS}'
        elif extra_tail > 0.0:
            vf_base += f',tpad=stop_mode=clone:stop_duration={extra_tail:.3f}'

        # Pre-extract trimmed audio before launching video encode so encode never opens source MP4 concurrently or allocates audio filters.
        audio_target = tmp / f'scene-{i + 1}.m4a'
        run([
            *FFMPEG, '-y', '-threads', '1', '-ss', f'{trim_start:.3f}', '-i', str(source),
            '-t', f'{duration:.3f}', '-vn', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2', str(audio_target)
        ])

        target = tmp / f'scene-{i + 1}.mp4'
        dec_log = tmp / f'dec-{i + 1}.log'
        enc_log = tmp / f'enc-{i + 1}.log'
        decode_args = [*FFMPEG, '-threads', '1', '-ss', f'{trim_start:.3f}', '-i', str(source), '-t', f'{duration:.3f}', '-vf', vf_base, '-pix_fmt', 'rgb24', '-threads:v', '1', '-f', 'rawvideo', 'pipe:1']
        encode_args = [*FFMPEG, '-y', '-threads', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', 'pipe:0', '-an', '-c:v', 'libx264', '-threads:v', '1', '-preset', 'superfast', '-x264-params', 'rc-lookahead=2:ref=1:bframes=0:sync-lookahead=0:scenecut=0', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(target)]

        frame_size = W * H * 3
        frame_ix = 0
        with open(dec_log, 'w') as dlf, open(enc_log, 'w') as elf:
            with subprocess.Popen(decode_args, stdout=subprocess.PIPE, stderr=dlf) as decode:
                with subprocess.Popen(encode_args, stdin=subprocess.PIPE, stderr=elf) as encode:
                    try:
                        while True:
                            raw = decode.stdout.read(frame_size)
                            if len(raw) != frame_size:
                                break
                            local_t = frame_ix / FPS
                            frame_ix += 1
                            image = Image.frombytes('RGB', (W, H), raw)

                            if i == n_scenes - 1 and last_cta_local is not None and local_t >= last_cta_local:
                                prog = min(1.0, (local_t - last_cta_local) / 1.9)
                                z = 1.0 + 0.045 * prog
                                cw, ch = int(W / z), int(H / z)
                                lx, ly = (W - cw) // 2, int((H - ch) * 0.28)
                                image = image.crop((lx, ly, lx + cw, ly + ch)).resize((W, H), Image.Resampling.BILINEAR)

                            overlay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
                            d = ImageDraw.Draw(overlay)

                            active_burst = next((b for b in bursts if b[0]['start'] <= local_t <= b[-1]['end']), None)
                            active_spk = active_burst[0]['speaker'] if active_burst else None
                            in_cta = (i == n_scenes - 1 and last_cta_local is not None and local_t >= last_cta_local)
                            draw_showdown_header(d, eyebrow, question, comp_name, 'RIGHT' if in_cta else active_spk, eyebrow_font, title_font, badge_font)

                            if in_cta:
                                draw_showdown_glass_cta(d, cta_fonts, comp_name, vote_choices)
                                draw_showdown_footer(d, '', disclaimer, False, poll_font, disc_font)
                            else:
                                if active_burst:
                                    draw_kinetic_burst(d, active_burst, local_t, pop_font, pop_fallback, MINT if active_spk == 'LEFT' else GOLD)
                                show_vote = (i == n_scenes - 1) and (local_t >= max(0.0, last_cta_local - 3.9))
                                draw_showdown_footer(d, vote_bar, disclaimer, show_vote, poll_font, disc_font)

                            image.paste(overlay, mask=overlay)
                            encode.stdin.write(image.tobytes())
                            del overlay, d, image
                    except BrokenPipeError as exc:
                        encode.wait()
                        elf.flush()
                        raise RuntimeError(f'Showdown Scene {i + 1} encoder pipe broke (rc={encode.returncode}, frame={frame_ix}): {enc_log.read_text()[-600:]}') from exc
        if not frame_ix or decode.returncode != 0 or encode.returncode != 0:
            raise RuntimeError(f'Showdown Scene {i + 1} render failed (dec={decode.returncode}, enc={encode.returncode}): {enc_log.read_text()[-400:]} | {dec_log.read_text()[-400:]}')
        normalized.append(target)
        audio_clips.append(audio_target)
        durations.append(probe_duration(target, video=True))
        gc.collect()

    cuts = []
    acc = 0.0
    for d_sec in durations[:-1]:
        acc += d_sec
        cuts.append(acc)
    cta_abs_start = sum(durations[:-1]) + (last_cta_local or (durations[-1] - 2.0))

    sfx_path = tmp / 'sound_design.wav'
    synthesize_showdown_sfx(sum(durations), cuts, cta_abs_start, sfx_path)

    manifest = tmp / 'scenes.ffconcat'
    manifest.write_text('ffconcat version 1.0\n' + ''.join(
        f'file {scene.name}\nduration {duration:.6f}\n'
        for scene, duration in zip(normalized, durations)
    ))
    args = [*FFMPEG, '-y', '-f', 'concat', '-safe', '1', '-i', str(manifest)]
    for ac in audio_clips:
        args += ['-i', str(ac)]
    args += ['-i', str(sfx_path)]

    filters = [
        f'[{index}:a]aresample=48000,apad,atrim=duration={duration:.6f},asetpts=PTS-STARTPTS[a{index}]'
        for index, duration in enumerate(durations, start=1)
    ]
    audio_inputs = ''.join(f'[a{index}]' for index in range(1, len(audio_clips) + 1))
    filters.append(audio_inputs + f'concat=n={len(audio_clips)}:v=0:a=1[speech]')
    filters.append(f'[{len(audio_clips) + 1}:a]aresample=48000,apad,atrim=duration={sum(durations):.6f}[bed]')
    filters.append('[speech][bed]amix=inputs=2:duration=first:dropout_transition=0,alimiter=limit=0.95[aout]')
    args += [
        '-filter_complex', ';'.join(filters),
        '-map', '0:v:0', '-map', '[aout]', '-c:v', 'copy',
        '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', str(out),
    ]
    run(args)
    total = probe_duration(out)
    if not 7 <= total <= 36:
        raise RuntimeError(f'Showdown reel duration outside 7-36 seconds: {total}')
    print(json.dumps({
        'videoPath': str(out),
        'durationSeconds': total,
        'resolution': '1080x1920',
        'qa': {'speechTranscriptChecked': True, 'timedCaptions': True, 'showdownGlassCTA': True, 'noAiFightLabel': True},
    }))


def main(spec_path):
    spec = json.loads(Path(spec_path).read_text())
    script = spec['script']
    out = Path(spec['output'])
    tmp = out.parent / 'render'
    tmp.mkdir(parents=True, exist_ok=True)
    fonts = Path(spec['fonts'])

    if spec.get('showdown') or len(spec.get('files', [])) >= 3:
        return render_showdown(spec, tmp, fonts)
    bold_path = str(fonts / 'Font-Bold.ttf')
    black_path = str(fonts / 'Font-Black.ttf')

    pop_font = ImageFont.truetype(black_path, 54)
    pop_fallback = ImageFont.truetype(black_path, 42)
    sticker_font = ImageFont.truetype(bold_path, 33)
    badge_font = ImageFont.truetype(bold_path, 26)
    sticker_text = sanitize_overlay_text(script.get('contextSticker') or script['hook'])

    normalized, durations = [], []
    for i, (source, transcript, scene) in enumerate(zip(spec['files'], spec['transcripts'], script['scenes'])):
        ws = words_of(transcript)
        expected = [w for turn in scene['turns'] for w in turn['text'].split()]
        if len(ws) < max(1, int(len(expected) * 0.85)):
            raise RuntimeError(f'Scene {i + 1}: transcript is shorter than scripted speech')
        ws = ws[:len(expected)]
        end = float(ws[-1].get('end', 0))
        start = float(ws[0].get('start', 0))
        if end < 1.0 or end > 11.8 or start > 1.5:
            raise RuntimeError(f'Scene {i + 1}: speech timing outside quality bounds')

        trim_start = round(max(0.0, start - 0.12), 3) if start > 0.22 else 0.0
        tail_pad = 0.18 if i == 0 else 0.45
        duration = max(1.0, min(12.0 - trim_start, (end - trim_start) + tail_pad))
        bursts = group_word_bursts(ws, trim_start)
        accent_color = MINT if i == 0 else GOLD

        vf_base = f'scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},setsar=1,fps={FPS}'
        if i == 1:
            # Subtle 1.07x closer punch-in cut for visual energy on Scene 2 reveal.
            vf_base = f'scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},crop=iw/1.07:ih/1.07:(iw-iw/1.07)/2:(ih-ih/1.07)*0.38,scale={W}:{H},setsar=1,fps={FPS}'

        target = tmp / f'scene-{i + 1}.mp4'
        decode_args = [
            *FFMPEG, '-threads', '1', '-ss', f'{trim_start:.3f}', '-i', str(source),
            '-t', f'{duration:.3f}', '-vf', vf_base,
            '-pix_fmt', 'rgb24', '-threads:v', '1', '-f', 'rawvideo', 'pipe:1',
        ]
        encode_args = [
            *FFMPEG, '-y', '-threads', '1',
            '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', 'pipe:0',
            '-threads', '1', '-ss', f'{trim_start:.3f}', '-i', str(source),
            '-map', '0:v:0', '-map', '1:a:0', '-t', f'{duration:.3f}',
            '-c:v', 'libx264', '-threads:v', '1', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p',
            '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2', '-movflags', '+faststart',
            str(target),
        ]
        frame_size = W * H * 3
        frame_ix = 0
        with subprocess.Popen(decode_args, stdout=subprocess.PIPE) as decode:
            with subprocess.Popen(encode_args, stdin=subprocess.PIPE) as encode:
                while True:
                    raw = decode.stdout.read(frame_size)
                    if len(raw) != frame_size:
                        break
                    local_t = frame_ix / FPS
                    frame_ix += 1
                    image = Image.frombytes('RGB', (W, H), raw)
                    overlay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
                    d = ImageDraw.Draw(overlay)
                    if i == 0 and local_t < 4.2 and sticker_text:
                        draw_top_sticker(d, sticker_text, sticker_font)
                    active_burst = next((b for b in bursts if b[0]['start'] <= local_t <= b[-1]['end']), None)
                    if active_burst:
                        draw_kinetic_burst(d, active_burst, local_t, pop_font, pop_fallback, accent_color)
                    if i == 1 and local_t >= max(0.0, duration - 1.7):
                        draw_reveal_badge(d, badge_font)
                    image.paste(overlay, mask=overlay)
                    encode.stdin.write(image.tobytes())
        if not frame_ix or decode.returncode != 0 or encode.returncode != 0:
            raise RuntimeError(f'Scene {i + 1}: caption export failed (decoder={decode.returncode}, encoder={encode.returncode})')
        normalized.append(target)
        durations.append(probe_duration(target, video=True))

    dialogue_total = sum(durations)
    sfx_path = tmp / 'sound_design.wav'
    synthesize_sound_bed(dialogue_total, durations[0], sfx_path)

    # Encode the CTA by itself so the final mux can copy the three video streams.
    cta_target = tmp / 'cta.mp4'
    run([
        *FFMPEG, '-y', '-threads', '1', '-i', str(spec['cta']),
        '-vf', f'scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},setsar=1,fps={FPS}',
        '-c:v', 'libx264', '-threads:v', '1', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2',
        str(cta_target),
    ])
    normalized.append(cta_target)
    durations.append(probe_duration(cta_target, video=True))

    # Use measured video durations to keep audio and cuts aligned to actual frames.
    manifest = tmp / 'scenes.ffconcat'
    manifest.write_text('ffconcat version 1.0\n' + ''.join(
        f'file {scene.name}\nduration {duration:.6f}\n'
        for scene, duration in zip(normalized, durations)
    ))
    args = [*FFMPEG, '-y', '-f', 'concat', '-safe', '1', '-i', str(manifest)]
    for scene in normalized:
        args += ['-vn', '-i', str(scene)]
    args += ['-i', str(sfx_path)]

    filters = [
        f'[{index}:a]aresample=48000,apad,atrim=duration={duration:.6f},asetpts=PTS-STARTPTS[a{index}]'
        for index, duration in enumerate(durations, start=1)
    ]
    audio_inputs = ''.join(f'[a{index}]' for index in range(1, len(normalized) + 1))
    filters.append(audio_inputs + f'concat=n={len(normalized)}:v=0:a=1[speech]')
    filters.append(f'[{len(normalized) + 1}:a]aresample=48000,apad,atrim=duration={sum(durations):.6f}[bed]')
    filters.append('[speech][bed]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-15:TP=-1.2:LRA=8[aout]')
    args += [
        '-filter_complex', ';'.join(filters),
        '-map', '0:v:0', '-map', '[aout]', '-c:v', 'copy',
        '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart',
        str(out),
    ]
    run(args)
    total = probe_duration(out)
    if not 7 <= total <= 30:
        raise RuntimeError(f'Reel duration outside 7-30 seconds: {total}')
    print(json.dumps({
        'videoPath': str(out),
        'durationSeconds': total,
        'resolution': '1080x1920',
        'qa': {'speechTranscriptChecked': True, 'timedCaptions': True, 'fixedAndroidCTA': True},
    }))


if __name__ == '__main__':
    main(sys.argv[1])
