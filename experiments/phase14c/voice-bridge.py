"""Compile a new universal spec and researched narration into the v1.1 audio interface."""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LIGHT = {'backgroundTop': '#050A13', 'backgroundBottom': '#12283A', 'edgeShadeOpacity': .85, 'nebulaOpacity': .22}
COMPOSITIONS = {'anchoredOrbit': 'journey-follow-path', 'parallelComparison': 'side-by-side-comparison',
                'mechanismDetail': 'macro-insert', 'perspectiveHandOff': 'journey-follow-path',
                'causePath': 'journey-follow-path', 'revealPayoff': 'character-reaction-closeup'}


def read(file):
    return json.loads(Path(file).read_text(encoding='utf-8-sig'))


def write(file, data):
    Path(file).write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')


def build(research, spec, project):
    if not project.name.startswith(('cosmic-phase14c-', 'cosmic-tomhung-topic-')):
        raise ValueError('Use a new TomHung topic project for the audio interface')
    project.mkdir(parents=True, exist_ok=True)
    title = spec['title']
    hook = research['hook']
    script, sources = research['script'], research['sources']
    assert len(script) == len(spec['scenes']) and script[0]['text'].startswith(title)
    source_urls = {s['id']: s['url'] for s in sources}
    shots, beats, claims = [], [], []
    for seq, (line, scene) in enumerate(zip(script, spec['scenes'], strict=True), start=1):
        shot_id = scene['id']
        subject = line.get('legacyHero', research['legacyHero'])
        character = scene.get('host')
        is_hook = seq == 1
        family = 'character-led-opening' if is_hook else COMPOSITIONS[scene['composition']]
        claim_id = f'CL-{seq:02d}'
        ids = line['sourceIds']
        urls = [source_urls[i] for i in ids]
        hero = {'id': 'hero', 'kind': subject, 'layerId': 'world', 'position': {'x': 540, 'y': 895}, 'baseRadius': 254,
                'isHero': True, 'motionLayers': [{'presetId': 'gentle-float', 'slot': 'primary'}]}
        objects = [hero]
        if character:
            side = character.get('side', 'left')
            poses = {'surprise': 'surprise', 'thinking': 'look-at', 'explain': 'talk-gesture', 'brand-signature': 'brand-signature'}
            motion = poses.get(character['motion'], character['motion'])
            host_state = {'frame': 0, 'motion': motion, 'emotion': 'surprised' if is_hook else 'explaining',
                          'facing': 'three-quarter-right' if side == 'left' else 'three-quarter-left', 'gestureTargetObjectId': 'hero', 'safeMarginPx': 96}
            objects.append({'id': 'host', 'kind': 'tomhung-cosmic-v1', 'layerId': 'foreground', 'position': {'x': 210 if side == 'left' else 850, 'y': 1290},
                            'baseRadius': 118, 'tomhungStates': [host_state]})
        shots.append({'id': shot_id, 'chapterId': 'ch01_story', 'narrativePurpose': scene['objective'], 'background': 'deep-space',
                      'character': 'tomhung-cosmic-v1', 'motion': 'talk', 'expression': 'focused', 'camera': 'wide',
                      'dialogueText': line['text'], 'voiceId': 'voice-tomhung', 'role': 'narrator',
                      'audioCues': {'ambience': 'deep-space-bed', 'scoreMood': 'tomhung-nebula-reverie'},
                      'transitionIn': {'type': 'cut', 'overlapFrames': 0},
                      'motionScene': {'sceneGroupId': shot_id, 'compositionFamily': family, 'theme': LIGHT, 'objects': objects,
                                      'cameraDirector': {'preset': 'slow-push-in', 'targetObjectId': 'hero', 'startZoom': 1, 'endZoom': 1.045}}})
        claims.append({'id': claim_id, 'statement': line['claim'], 'category': 'simplified-model', 'sourceIds': ids, 'sourceUrls': urls,
                       'applicabilityConditions': line.get('qualification', 'Minh họa cơ chế, dùng số gần đúng nếu có.'),
                       'confidence': 'high', 'shotIds': [shot_id]})
        beats.append({'beatId': f'beat-{seq}', 'shotId': shot_id, 'narration': line['text'], 'scientificClaim': line['claim'],
                      'viewerQuestion': title if is_hook else line['question'], 'visualEvidence': scene['objective'], 'subject': 'hero',
                      'subjectAction': scene['objective'], 'hostAction': 'Dẫn mắt đến chủ thể' if character else 'Nhường khung hình cho sơ đồ',
                      'hostPresence': 'hero' if character else 'offscreen', 'cameraIntent': scene['objective'], 'compositionFamily': family,
                      'transitionMotivation': 'Nối mốc nhận diện sang bước tiếp theo của lời thoại.', 'expectedViewerTakeaway': line['claim'],
                      'sourceReference': urls[0], 'requiredVisualKinds': [subject]})
    brief = {'schemaVersion': '2.0', 'id': project.name, 'title': title, 'width': 1080, 'height': 1920, 'fps': 30, 'seed': 1048,
             'style': 'cosmic-motion-v1', 'timingSource': 'aligned-vo', 'captionMode': 'cinematic', 'showProgressBar': False, 'showTitleBanner': False,
             'caption': {'fontFamily': 'Segoe UI, Arial, sans-serif', 'fontSize': 53, 'color': '#FFF6E8', 'highlight': '#FFD42A', 'outline': '#061821',
                         'outlineWidth': 5, 'lineSpacing': 1.22, 'maxLines': 2, 'safeZone': 'mobile-9x16'},
             'visibilityPolicy': {'showSourceAttribution': False, 'showTechnicalAnnotations': False, 'showDebugOverlay': False,
                                  'showScaleDisclaimerWhenRequired': False, 'showSubtitles': True, 'showScientificLabels': True,
                                  'showEducationalCallouts': True},
             'motionTimeline': {'runtimeVersion': 'cosmic-motion-1.5.0', 'layers': [{'id': 'world', 'depth': 1}, {'id': 'foreground', 'depth': 1.3}],
                                'visualExplanationPlan': {'schemaVersion': '1.0', 'briefId': project.name, 'centralQuestion': title, 'beats': beats}},
             'rhythmicAudio': {'masteringPreset': 'shorts-14lufs', 'audioMixPreset': 'cinematic-balanced', 'autoSoundDirection': True,
                               'maxSfxGainDb': -8, 'minVoHeadroomDb': 5, 'breathPockets': [], 'semanticCues': []}, 'shots': shots}
    hook_plan = {'schemaVersion': '1.0', 'state': 'authored', 'topic': title, 'centralQuestion': title, 'spokenText': shots[0]['dialogueText'],
                 'title': title, 'heroObjectId': 'hero', 'expectedPayoff': claims[-1]['statement'], 'payoffShotId': shots[-1]['id'],
                 'payoffClaimId': claims[-1]['id'], 'selectedCandidateId': 'c1', 'endFrame': 88,
                 'textMotion': 'Chữ khóa xuất hiện cùng âm hiệu TomHưng.', 'cameraMovement': spec['scenes'][0]['objective'],
                 'soundImpact': 'Một âm hiệu Signature Sound đúng nhịp chữ khóa.', 'transition': 'Giữ chủ thể từ câu hỏi sang lời giải.', **hook}
    write(project / 'brief.json', brief)
    write(project / 'hook-plan.json', hook_plan)
    write(project / 'source-ledger.json', {'schemaVersion': '1.0', 'projectId': project.name, 'verifiedAt': research['verifiedAt'], 'sources': sources})
    write(project / 'claim-ledger.json', {'schemaVersion': '1.0', 'projectId': project.name, 'claims': claims})
    write(project / 'comprehension-questions.json', {'schemaVersion': '1.0', 'briefId': project.name, 'questions': [
        {'id': f'q{i+1}', 'question': line['question'], 'expectedAnswer': line['claim'], 'requiredChannels': ['narration', 'visual'],
         'evidenceShotId': shots[i]['id'], 'humanCheckStatus': 'pending'} for i, line in enumerate(script)]})
    (project / 'script.md').write_text('# '+title+'\n\n'+'\n\n'.join(f"## {shot['id']}\n\n{shot['dialogueText']}" for shot in shots)+'\n', encoding='utf-8')


if __name__ == '__main__':
    source, spec, folder = sys.argv[1:]
    build(read(source), read(spec), ROOT / 'projects' / folder)
