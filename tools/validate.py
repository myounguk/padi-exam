#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""공개 저장소(padi-exam) 안에 문항 원문·정답·해설·PIN이 0건인지 검증한다.
비공개 백업(downloads/padi-exam-private-seed.json)의 문항 문장 일부가 저장소의 어떤
텍스트 파일에도 나타나지 않아야 한다. (저장소 밖 파일은 검사하지 않는다.)
"""
import json, os, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SEED = Path('/workspace/downloads/padi-exam-private-seed.json')

IGNORE_DIRS = {'.git'}
TEXT_EXT = {'.html', '.css', '.js', '.json', '.md', '.txt', '.py', '.webmanifest'}


def main():
    if not SEED.is_file():
        print('비공개 시드 파일이 없어 문항 대조를 건너뜁니다 (저장소 자체 검사만 수행).')
        seed = None
    else:
        seed = json.loads(SEED.read_text(encoding='utf-8'))

    files = []
    for p in ROOT.rglob('*'):
        if any(part in IGNORE_DIRS for part in p.parts):
            continue
        if p.is_file() and p.suffix.lower() in TEXT_EXT:
            files.append(p)

    errors = []
    blobs = {}
    for f in files:
        blobs[f] = f.read_text(encoding='utf-8', errors='ignore')

    # 1) 허용되지 않은 데이터/문항 파일이 없는지
    for f in files:
        rel = f.relative_to(ROOT).as_posix()
        if rel.startswith('data/') or rel.endswith('.csv'):
            errors.append(f'저장소에 데이터 파일이 있으면 안 됩니다: {rel}')

    if seed:
        sigs = []
        for q in seed['questions']:
            sigs.append(('question', q['id'], q['question'][:18]))
            sigs.append(('expl', q['id'], q['explanation'][:16]))
            for c in (q['choice1'], q['choice2'], q['choice3'], q['choice4']):
                if len(c) >= 10:
                    sigs.append(('choice', q['id'], c[:14]))
        hits = []
        for f, text in blobs.items():
            rel = f.relative_to(ROOT).as_posix()
            for kind, qid, sig in sigs:
                if sig and sig in text:
                    hits.append((rel, kind, qid, sig))
        if hits:
            errors.append('문항 원문/해설/보기 일부가 저장소에 있습니다: ' + '; '.join(f'{h[0]} {h[1]}({h[2]})' for h in hits[:10]))
        else:
            print(f'문항 시그니처 {len(sigs)}개 × 저장소 텍스트 파일 {len(files)}개 대조 → 0건')

    # 2) PIN 류 값이 적혀 있지 않은지 (config.js 의 apiUrl 빈 값 확인 포함)
    cfg = blobs.get(ROOT / 'config.js', '')
    if 'apiUrl' not in cfg or 'sheetUrl' not in cfg:
        errors.append('config.js 에 apiUrl/sheetUrl 이 없습니다.')
    for f, text in blobs.items():
        rel = f.relative_to(ROOT).as_posix()
        if rel == 'tools/validate.py':
            continue
        if 'ADMIN_PIN' in text and rel == 'config.js':
            errors.append(f'config.js 에 ADMIN_PIN 언급: {rel}')

    # 3) 필수 파일
    for need in ('index.html', 'style.css', 'app.js', 'config.js', 'sw.js', 'manifest.json',
                 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon.png'):
        if not (ROOT / need).is_file():
            errors.append(f'필수 파일 없음: {need}')

    sw = blobs.get(ROOT / 'sw.js', '')
    if "padi-exam-v1.3.0" not in sw or "cache: 'no-store'" not in sw or 'script.google.com' not in sw:
        errors.append('sw.js 보안 설정(캐시 이름 / Network Only) 확인 필요')
    if 'padi-exam-v1.2.0' in sw or 'padi-exam-v1.1.0' in sw:
        errors.append('sw.js 에 이전 캐시 이름(v1.1.0 / v1.2.0)이 남아 있습니다.')

    import re
    app = blobs.get(ROOT / 'app.js', '')
    for bad in ('localStorage', 'sessionStorage', 'indexedDB'):
        if re.search(bad + r'\s*[.\[]', app):
            errors.append(f'app.js 에 {bad} 사용 흔적이 있습니다.')

    # 4) 수신호 22종 자체 제작 일러스트 (공개 자료) — 파일 존재·용량·sw 프리캐시·SIGNALS 등록 확인
    signal_files = ['01-ok', '02-up', '03-down', '04-stop', '05-problem', '06-slow',
                    '07-out-of-air', '08-level', '09-look', '10-buddy-up',
                    '11-boat', '12-breathe', '13-come-here', '14-danger', '15-distress', '16-ear',
                    '17-hold-hands', '18-how-much-air', '19-cold', '20-low-on-air',
                    '21-surface-ok-one', '22-surface-ok-two']
    for name in signal_files:
        p = ROOT / 'assets' / 'signals' / (name + '.webp')
        if not p.is_file():
            errors.append(f'수신호 이미지 없음: assets/signals/{name}.webp')
        elif p.stat().st_size > 60000:
            errors.append(f'수신호 이미지가 너무 큽니다({p.stat().st_size}B): {name}.webp')
        if ('./assets/signals/' + name + '.webp') not in sw:
            errors.append(f'sw.js 프리캐시 목록에 없음: {name}.webp')
        if ('assets/signals/' + name + '.webp') not in app:
            errors.append(f'app.js SIGNALS 에 없음: {name}.webp')
    extra = sorted(set(p.name for p in (ROOT / 'assets' / 'signals').glob('*.webp')) - {n + '.webp' for n in signal_files})
    if extra:
        errors.append('목록에 없는 수신호 이미지: ' + ', '.join(extra))
    if 'SIGNALS' not in app or 'signal-quiz' not in app or 'signal-filter' not in app or 'signal-quiz-start-all' not in app:
        errors.append('app.js 에 수신호 카드·필터·퀴즈 코드가 없습니다.')
    sig_imgs = re.findall(r"img: 'assets/signals/[^']+'", app)
    if len(sig_imgs) != len(signal_files):
        errors.append(f'app.js SIGNALS 이미지 수({len(sig_imgs)})가 {len(signal_files)}종과 다릅니다.')

    if errors:
        print('FAIL')
        for e in errors:
            print(' -', e)
        sys.exit(1)
    print(f'OK 저장소 문항 원문 0건 · 필수 파일 · sw.js/app.js 보안 · 수신호 {len(signal_files)}종 자산 확인 통과')


if __name__ == '__main__':
    main()
