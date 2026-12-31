#!/usr/bin/env python3
"""
Проверка содержания сезона для вкладки «Арабский» (arabic/season1.json).

Назначение: до выкладки поймать ошибки, которые страница не простит: битые ссылки между
уроками, правилами, сценами и уликами; упражнения не по формату; проверки d20 вне 8–18 (во втором сезоне 18–28: бонус за слова к его началу уже +10);
навык в проверке, которого к этому уроку ещё не было; арабский текст сцены со словами,
которые ещё не выучены; сюжетные тексты без огласовок в сериях 1–12; длинное тире.
С урока 12 (новый формат сцен): в сцене не меньше 10 разных выученных слов, среди них все
слова своего урока; арабские вставки в тексте – [[арабский|перевод]], перевод обязателен.
Внешних API нет. Запуск:  python3 arabic/check_season.py arabic/season1.json
Выход 0 – ошибок нет; предупреждения печатаются, но не мешают.
"""
import json, re, sys

NEW_FORMAT = 12   # с этого урока сцены в новом, длинном формате
NEW_LAST = 104    # последний урок, чья сцена уже переписана (расти по мере переписывания)
S2 = 53           # с этого урока второй сезон: 15 упражнений на правило, сложности 18–28
FULL_EP = 26      # по эту серию арабский текст с полными огласовками
# Слова, которым учат правила, а не словарь: слово -> урок
GRAM = {'سوف': 65, 'لن': 66, 'يا': 71, 'بلا': 53, 'هؤلاء': 53, 'لها': 53, 'ورق': 53, 'أخوين': 57, 'أمانة': 76}  # أمانة в сцене 76 объяснено в тексте
NAMES = {'حسن', 'سعيدة', 'شهاب'}
NEW_SKIP = {13}   # сцена 13 пройдена в старом формате и не переписывалась
HAR = re.compile('[ً-ٰٟـ]')
AR_WORD = re.compile('[ء-يٱً-ٰٟـ]+')
PREFIX = ['و', 'ف']
PREP = ['ب', 'ل', 'ك']
SUFFIX = ['هما', 'هم', 'كم', 'نا', 'ها', 'ه', 'ك', 'ي', 'ت']

def bare(s): return HAR.sub('', s).replace('ٱ', 'ا')

def forms(tok):
    """Варианты разбора слова: союз, предлог, артикль, слитное местоимение, ة→ت."""
    out = set()
    stems = {tok}
    for p in PREFIX:
        if tok.startswith(p) and len(tok) > 2: stems.add(tok[1:])
    for s in list(stems):
        for p in PREP:
            if s.startswith(p) and len(s) > 2: stems.add(s[1:])
        if s.startswith('لل') and len(s) > 3: stems.add('ال' + s[2:])
    for s in list(stems):
        if s.startswith('ال') and len(s) > 3: stems.add(s[2:])
    for s in list(stems):
        for suf in SUFFIX:
            if s.endswith(suf) and len(s) > len(suf) + 1:
                b = s[:-len(suf)]; stems.add(b)
                if b.endswith('ت'): stems.add(b[:-1] + 'ة')
        if s.endswith('ا') and len(s) > 2: stems.add(s[:-1])  # танвин «-ан» пишется с алифом
        if s.endswith(('ين', 'ان')) and len(s) > 4: stems.add(s[:-2])  # двойственное
    for s in stems:
        out.add(s)
        if s.startswith('ال'): out.add(s[2:])
    return out

def main(path):
    c = json.load(open(path, encoding='utf-8'))
    err, warn = [], []
    W = {w['id']: w for w in c['words']}
    P, R = {}, {}
    for r in c['rules']:
        R[r['id']] = r
        for p in r['parts']:
            P[p['id']] = (r['id'], p)
    E = {e['n']: e for e in c['episodes']}
    S = c['scenes']

    # слова
    seen_ids = set()
    for w in c['words']:
        if w['id'] in seen_ids: err.append('слово %s повторяется' % w['id'])
        seen_ids.add(w['id'])
        if not re.fullmatch('[a-z0-9_]{1,20}', w['id']): err.append('плохой id слова %s' % w['id'])
        if bare(w['ar']) != w['bare']: err.append('%s: bare не совпадает с ar' % w['id'])
        if not HAR.search(w['ar']) and len(w['bare']) > 1: warn.append('%s: нет огласовок' % w['id'])
        # варианты ответа подбираются по части речи, смысловым группам и списку синонимов
        if not w.get('pos') or not w.get('g'): err.append('%s: нет pos или g (часть речи, смысловые группы)' % w['id'])
        for x in w.get('no', []):
            if x == w['id'] or x not in W or w['id'] not in W[x].get('no', []): err.append('%s: no – %s не взаимно или нет такого слова' % (w['id'], x))
    bares = {}
    for w in c['words']:
        bares.setdefault((w['bare'], w['ru']), []).append(w['id'])
    for k, v in bares.items():
        if len(v) > 1: err.append('дубли слова %s: %s' % (k, v))

    # уроки
    learned_at = {}
    rule_at = {}
    for i, u in enumerate(c['units']):
        if u['n'] != i + 1: err.append('урок %d: номер %d вне порядка' % (i + 1, u['n']))
        if len(u['words']) not in (5, 10): warn.append('урок %d: слов %d' % (u['n'], len(u['words'])))
        for wid in u['words']:
            if wid not in W: err.append('урок %d: нет слова %s' % (u['n'], wid))
            elif wid in learned_at: err.append('слово %s в двух уроках' % wid)
            else: learned_at[wid] = u['n']
        if 'part' in u:
            if u['part'] not in P: err.append('урок %d: нет части правила %s' % (u['n'], u['part']))
            else:
                rid = P[u['part']][0]
                rule_at.setdefault(rid, []).append(u['n'])
        elif 'review' in u:
            for rid in u['review']:
                if rid not in R: err.append('урок %d: нет правила %s' % (u['n'], rid))
                elif rid not in rule_at: err.append('урок %d: повторение правила %s до его изучения' % (u['n'], rid))
        else: err.append('урок %d: нет ни части правила, ни повторения' % u['n'])
        if u.get('scene') and u['scene'] not in S: err.append('урок %d: нет сцены %s' % (u['n'], u['scene']))

    # правила и упражнения
    for rid, (r, p) in {k: v for k, v in P.items()}.items():
        ex = p['ex']
        rich = isinstance(p.get('explain'), list)
        lo, hi = ((15, 15) if (rule_at.get(r) or [0])[0] >= S2 else (12, 15)) if rich else (5, 6)
        if not lo <= len(ex) <= hi: err.append('%s: упражнений %d (нужно %d–%d)' % (rid, len(ex), lo, hi))
        if rich:
            BLK = {'h', 'tip', 'err', 'anat', 'flow', 'cmp', 'groups', 'ex', 'grid', 'pos', 'page', 'ref'}
            n_chars = 0
            for b in p['explain']:
                if isinstance(b, str): n_chars += len(b); continue
                k = set(b) & BLK
                if len(k) != 1: err.append('%s: неизвестный блок %s' % (rid, list(b)))
                n_chars += len(json.dumps(b, ensure_ascii=False)) // 2
                if 'ref' in b:
                    # напоминание о прошлом правиле: часть должна существовать и идти раньше, у каждого примера – арабский
                    un = {u.get('part'): u['n'] for u in c['units'] if u.get('part')}
                    if b['ref'] not in P: err.append('%s: напоминание о несуществующем %s' % (rid, b['ref']))
                    elif un.get(b['ref'], 999) >= un.get(rid, 0): err.append('%s: напоминание о правиле, которое ещё не пройдено (%s)' % (rid, b['ref']))
                    if not b.get('items') or any(not x.get('ar') for x in b['items']): err.append('%s: в напоминании нет арабских примеров' % rid)
                if 'pos' in b:
                    for x in b['pos']:
                        if x['w'] not in ('over', 'under', 'in', 'on', 'at', 'between', 'from', 'to', 'with'): err.append('%s: позиция %s' % (rid, x['w']))
            if n_chars < 1200: err.append('%s: объяснение короткое (%d)' % (rid, n_chars))
            apply_n = sum(1 for e in ex if e['t'] in ('type', 'build', 'tap'))
            if apply_n * 2 < len(ex): err.append('%s: упражнений на применение меньше половины (%d из %d)' % (rid, apply_n, len(ex)))
        for j, e in enumerate(ex):
            if e['t'] == 'choice':
                if not (0 <= e['a'] < len(e['opts'])): err.append('%s/%d: ответ вне вариантов' % (rid, j + 1))
                if len(set(e['opts'])) != len(e['opts']): err.append('%s/%d: одинаковые варианты' % (rid, j + 1))
            elif e['t'] == 'type':
                al = [bare(a) for a in (e['a'] if isinstance(e['a'], list) else [e['a']])]
                if len({re.sub('[أإآ]', 'ا', a) for a in al}) < len(set(al)):
                    err.append('%s/%d: среди ответов есть написание без хамзы' % (rid, j + 1))
                for a in e['a']:
                    if HAR.search(a): err.append('%s/%d: ответ для набора с огласовками' % (rid, j + 1))
                    if not re.search('[ء-ي]', a): err.append('%s/%d: ответ не арабский' % (rid, j + 1))
            elif e['t'] == 'build':
                pool = sorted(e['tiles'] + e.get('x', []))
                for a in e['a']:
                    toks = a.split(' ')
                    if sorted(toks) != sorted(e['tiles']): err.append('%s/%d: ответ не из плиток: %s' % (rid, j + 1, a))
                if len(e['tiles']) < 2: err.append('%s/%d: мало плиток' % (rid, j + 1))
            elif e['t'] == 'tap':
                if not (0 <= e['a'] < len(e['words'])): err.append('%s/%d: ответ вне слов' % (rid, j + 1))
                elif e.get('fix'):
                    # верный ответ один: правильная фраза отличается только словом a, остальные слова на своих местах
                    w, fx, k = e['words'], e['fix'].split(), e['a']
                    tail = len(w) - k - 1
                    if len(fx) < len(w) or fx[:k] != w[:k] or fx[len(fx) - tail:] != w[k + 1:]:
                        err.append('%s/%d: в tap ошибка не в одном слове' % (rid, j + 1))
            else: err.append('%s/%d: неизвестный тип %s' % (rid, j + 1, e['t']))
            if len(json.dumps(e, ensure_ascii=False)) and '—' in json.dumps(e, ensure_ascii=False): err.append('%s/%d: длинное тире' % (rid, j + 1))

    # сцены
    unit_of_scene = {u['scene']: u['n'] for u in c['units'] if u.get('scene')}
    for u in c['units']:
        for x in u.get('alt', []):
            unit_of_scene[x['scene']] = u['n']
            if x['scene'] not in S: err.append('урок %d: нет сцены-развилки %s' % (u['n'], x['scene']))
    set_flags = set()
    used_flags = set()
    def walk_text(items, sid, n, ep):
        for b in items or []:
            if isinstance(b, str): check_str(b, sid); check_inline(b, sid, n, ep); continue
            if 'if' in b: used_flags.update(flags_of(b['if']))
            if 'read' in b: check_read(b['read'], sid, n, ep)
            for k in ('text', 'say'):
                if k in b and isinstance(b[k], str): check_str(b[k], sid); check_inline(b[k], sid, n, ep)
    def flags_of(cond):
        return [x.strip().lstrip('!') for x in re.split('[&|]', cond) if x.strip() and not re.match(r'!?(rep\d?|clock)', x.strip()) and x.strip().lstrip('!') != 'cold' and not x.strip().lstrip('!').startswith('clue:')]
    def check_str(s, sid):
        if '—' in s: err.append('%s: длинное тире' % sid)
    def known_bares(n):
        out = {W[w]['bare'] for w, at in learned_at.items() if at <= n}
        if n >= S2:
            out |= NAMES | {g for g, at in GRAM.items() if at <= n}
            for w, at in learned_at.items():
                if at <= n:
                    # формы из примечания: настоящее время, множественное, женский род
                    out |= {bare(x) for x in re.findall('(?:Настоящее время|Мн. ч.|Мн. ч. ломаное|Ж. р.): ([ء-يٱً-ٰٟـ]+)', W[w].get('note', ''))}
            out |= {p + x[1:] for x in list(out) if len(x) > 3 and x[0] == 'ي' for p in 'تنأ'} | {x[:-1] for x in list(out) if x[-1:] == 'ة' and len(x) > 4}
        return out
    def check_ar(text, sid, n, ep, where):
        kb = known_bares(n)
        for tok in AR_WORD.findall(text):
            b = bare(tok)
            if b in ('ال', 'و'): continue
            if not (forms(b) & kb):
                err.append('%s (урок %d, %s): слово «%s» ещё не выучено' % (sid, n, where, b))
        if ep <= FULL_EP and ep != 13 and AR_WORD.search(text) and not HAR.search(text):
            err.append('%s: в серии %d арабский текст без огласовок' % (sid, ep))
    def check_read(rd, sid, n, ep):
        check_ar(rd['ar'], sid, n, ep, 'надпись'); note_words(rd['ar'], sid, n)
    scene_words = {}
    bare_to_id = {}
    for w in c['words']: bare_to_id.setdefault(w['bare'], []).append(w['id'])
    def note_words(text, sid, n):
        for tok in AR_WORD.findall(text):
            for f in forms(bare(tok)):
                for wid in bare_to_id.get(f, []):
                    if learned_at.get(wid, 999) <= n: scene_words.setdefault(sid, set()).add(wid)
    def check_inline(s, sid, n, ep):
        for m in re.findall(r'\[\[(.+?)\]\]', s):
            if NEW_FORMAT <= n <= NEW_LAST and n not in NEW_SKIP and '|' not in m: err.append('%s: арабская вставка без перевода: %s' % (sid, m))
            m = m.split('|')[0]
            note_words(m, sid, n)
            if ep <= FULL_EP and ep != 13 and not HAR.search(m): err.append('%s: в серии %d вставка без огласовок: %s' % (sid, ep, m))
            # в репликах героя допускаем слова, которые он ошибочно читает (с пометкой в тексте) – только предупреждение
            kb = known_bares(n)
            for tok in AR_WORD.findall(m):
                if not (forms(bare(tok)) & kb): (err if n >= S2 else warn).append('%s: в тексте слово «%s» до его урока' % (sid, bare(tok)))

    for sid, sc in S.items():
        n = unit_of_scene.get(sid)
        if n is None: err.append('%s: сцена без урока' % sid); continue
        if sc['ep'] not in E: err.append('%s: нет серии %s' % (sid, sc['ep']))
        if sc.get('place') and sc['place'] not in {p['id'] for p in c['map']['places']}: err.append('%s: нет места %s' % (sid, sc['place']))
        ep = sc['ep']
        walk_text(sc['text'], sid, n, ep)
        walk_text(sc.get('after'), sid, n, ep)
        for f in (sc.get('fx') or {}).get('set', []): set_flags.add(f)
        sfx = sc.get('fx') or {}
        for cl in ([sfx['clue']] if isinstance(sfx.get('clue'), str) else sfx.get('clue', [])):
            if cl not in c['clues']: err.append('%s: нет улики %s' % (sid, cl))
        chs = sc.get('choices', [])
        if not chs: err.append('%s: нет выбора' % sid)
        ids = [x['id'] for x in chs]
        if len(set(ids)) != len(ids): err.append('%s: повтор id выбора' % sid)
        if all(x.get('if') for x in chs): err.append('%s: все варианты условные – может не остаться ни одного' % sid)
        for x in chs:
            check_str(x['text'], sid)
            if x.get('if'): used_flags.update(flags_of(x['if']))
            outs = []
            if 'check' in x:
                dc = x['check']['dc']
                lo, hi = (18, 28) if n >= S2 else (8, 18)
                if not lo <= dc <= hi: err.append('%s/%s: сложность %d вне %d–%d' % (sid, x['id'], dc, lo, hi))
                sk = x['check'].get('skill')
                if sk:
                    if sk not in R: err.append('%s/%s: нет навыка %s' % (sid, x['id'], sk))
                    elif min(rule_at.get(sk, [999])) > n: err.append('%s/%s: навык %s ещё не изучен к уроку %d' % (sid, x['id'], sk, n))
                if not x.get('ok') or not x.get('fail'): err.append('%s/%s: у проверки нет ветки успеха или провала' % (sid, x['id']))
                outs = [x.get('ok'), x.get('fail')]
            else:
                if not x.get('then'): err.append('%s/%s: нет исхода' % (sid, x['id']))
                outs = [x.get('then')]
            for o in outs:
                if not o: continue
                walk_text(o.get('text'), sid, n, ep)
                fx = o.get('fx') or {}
                set_flags.update(fx.get('set', []))
                for cl in ([fx['clue']] if isinstance(fx.get('clue'), str) else fx.get('clue', [])):
                    if cl not in c['clues']: err.append('%s/%s: нет улики %s' % (sid, x['id'], cl))
                for k in fx:
                    if k not in ('rep', 'clock', 'set', 'unset', 'clue', 'why'): err.append('%s/%s: неизвестный эффект %s' % (sid, x['id'], k))
    for sid, sc in S.items():
        n = unit_of_scene.get(sid)
        if n is None or not (NEW_FORMAT <= n <= NEW_LAST) or n in NEW_SKIP: continue
        got = scene_words.get(sid, set())
        if len(got) < 10: err.append('%s: выученных слов в сцене %d (нужно не меньше 10)' % (sid, len(got)))
        miss = [w for w in c['units'][n - 1]['words'] if w not in got]
        if miss: err.append('%s: нет слов своего урока: %s' % (sid, ', '.join(W[w]['bare'] for w in miss)))
    for f in sorted(used_flags - set_flags):
        warn.append('флаг «%s» проверяется, но нигде не ставится' % f)
    for e in c['episodes']:
        if e.get('cold') and '—' in e['cold']['text']: err.append('серия %d: длинное тире' % e['n'])
    raw = open(path, encoding='utf-8').read()
    if '—' in raw: err.append('в файле есть длинное тире')

    for w in warn: print('предупреждение:', w)
    for e in err: print('ОШИБКА:', e)
    print('слов %d, уроков %d, частей правил %d, сцен %d, улик %d; ошибок %d, предупреждений %d' %
          (len(c['words']), len(c['units']), len(P), len(S), len(c['clues']), len(err), len(warn)))
    return 1 if err else 0

if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'arabic/season1.json'))
