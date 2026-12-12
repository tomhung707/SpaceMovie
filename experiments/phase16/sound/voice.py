"""Audit the named local preset, weights and per-episode manifests without exporting voice data."""
import argparse
import json
from pathlib import Path

from direct import DEST, ROOT, STUDIO, load, read, save, sha

REV='b5daee790bf7f94da74232259b4d8388dd2b80a7'
REPO='pnnbao-ump/VieNeu-TTS-v3-Turbo'
PRESET='Xuân Vĩnh'
SDK='3.8.7'
MODEL_SOURCE=f'https://huggingface.co/{REPO}'
WEIGHTS_SOURCE=f'{MODEL_SOURCE}/tree/{REV}'
MODEL_CARD=MODEL_SOURCE+'#-usage-rights--licensing-faq'
SDK_LICENSE='https://pypi.org/project/vieneu/3.8.7/'
RECORD=Path(__file__).resolve().parent/'VOICE_EVIDENCE.md'

def voice_gate(utterances, policy):
    checks=[
        (policy.get('providerCommercialPresetRights')=='VERIFIED_BY_PUBLISHER','VOICE_PRESET_USAGE_UNVERIFIED'),
        (policy.get('providerPresetName')==PRESET,'VOICE_PRESET_NAME_MISMATCH'),
        (bool(policy.get('presetFileSha256')),'VOICE_PRESET_BYTES_UNVERIFIED'),
        (policy.get('weightsRevision')==REV,'VOICE_MODEL_VERSION_UNVERIFIED'),
        (bool(utterances),'VOICE_MANIFEST_MISSING'),
    ]
    for utterance in utterances:
        checks+= [(utterance.get('voiceId')=='voice-tomhung','VOICE_ASSET_ID_MISMATCH'),
                   (utterance.get('model')=='vieneu-v3-turbo','VOICE_ENGINE_MISMATCH'),
                   (utterance.get('revision')==REV,'VOICE_MODEL_FINGERPRINT_MISMATCH'),
                   (utterance.get('preset')==PRESET,'VOICE_MANIFEST_PRESET_MISMATCH'),
                   (utterance.get('voiceSourceHashVerified') is True,'VOICE_WAV_CHECKSUM_MISMATCH')]
    issue=sorted({reason for ok,reason in checks if not ok})
    return {'status':'UNVERIFIED' if issue else 'VERIFIED_COMMERCIAL_PRESET','issues':issue,
            'privateReviewAllowed':True,'autoPublishAllowed':False}

def voice_identity():
    sdk=STUDIO/'.venv-audio/Lib/site-packages'
    preset=sdk/'vieneu/assets/voices_v3_turbo.json'
    model=STUDIO/'.cache/huggingface/hub/models--pnnbao-ump--VieNeu-TTS-v3-Turbo/snapshots'/REV
    dist=sdk/f'vieneu-{SDK}.dist-info'
    profile=load(ROOT/'src/audio/tts/tomhung-voice-profile.json')
    runtime=read(ROOT/'scripts/audio/local.py')
    identity=load(preset)['presets']
    sdk_text=read(dist/'METADATA')
    if f'Version: {SDK}' not in sdk_text or profile['modelFingerprint']!=REV or profile['preset']!=PRESET:
        raise ValueError('Local SDK or voice profile differs from the reviewed source')
    if f'revision = "{REV}"' not in runtime or f'repo = "{REPO}"' not in runtime:
        raise ValueError('Runtime TTS pinned revision differs from the reviewed source')
    if PRESET not in identity or list(identity).index(PRESET)!=13:
        raise ValueError('Local preset name or order was changed')
    names=['config.json','denoiser.onnx','onnx_update/config.json','onnx_update/tokenizer.json',
           'onnx_update/vieneu_acoustic_cached.onnx','onnx_update/vieneu_backbone_shared.data',
           'onnx_update/vieneu_decode_step.onnx','onnx_update/vieneu_prefill.onnx','onnx_update/vieneu_v3_heads.npz']
    proofs={n:sha(model/n) for n in names}
    return {'sdkVersion':SDK,'sdkLicense':'Apache-2.0','sdkLicenseSource':SDK_LICENSE,
        'sdkLicenseSha256':sha(dist/'licenses/LICENSE'),'sdkNoticeSha256':sha(dist/'licenses/NOTICE'),
        'weightsRevision':REV,'weightsLicense':'Apache-2.0','weightsLicenseSource':WEIGHTS_SOURCE,
        'localWeightsArtifactSha256':proofs,'providerCommercialPresetRights':'VERIFIED_BY_PUBLISHER',
        'providerPresetRightsSource':MODEL_CARD,'providerPresetName':PRESET,
        'presetFileSha256':sha(preset),'sdkPresetCount':len(identity),'sdkPresetOrdinalOneBased':14,
        'usageScope':'Bundled SDK presets and generated speech. Independent private consent contracts and upstream training corpus references not public.',
        'privateSpeakerRelease':'UNVERIFIED_INDEPENDENTLY','voiceReferenceCloningUsed':False,
        'licenseNotesSourceSha256':sha(RECORD)}

def main():
    arguments=argparse.ArgumentParser()
    arguments.add_argument('manifests',type=Path,nargs='*')
    arguments.add_argument('--output',type=Path,default=DEST/'VOICE_LICENSE.json')
    args=arguments.parse_args()
    review=voice_identity()
    row={}
    for p in args.manifests:
        utterances=[]
        for item in load(p)['utterances']:
            root=p.absolute().parents[2]
            key=item['paramsHash']
            if len(key)!=64 or any(c not in '0123456789abcdef' for c in key):raise ValueError('Invalid TTS cache key')
            cache=root/'.cache/audio-tts'/f'{key}.json'
            if cache.exists():
                evidence=load(cache)
                if evidence.get('key')!=key or evidence.get('dependencyHash')!=key:raise ValueError('Voice cache key drift')
                inputs=evidence['inputsMeta']
                audio=root/'public'/item['audioPath']
                if not audio.resolve().is_relative_to((root/'public').resolve()):raise ValueError('Untrusted voice path')
                item.update(revision=inputs.get('revision'),preset=inputs.get('speech',{}).get('voiceId'),
                    voiceSourceHashVerified=audio.is_file() and sha(audio)==evidence['payload']['wavHash'],
                    voiceCacheReceiptSha256=sha(cache))
            utterances.append(item)
        row[p.parent.name]={**voice_gate(utterances,review),'utteranceCount':len(utterances),'manifestSha256':sha(p),
            'cacheReceiptSha256ByShot':{u['shotId']:u.get('voiceCacheReceiptSha256') for u in utterances}}
    result={**review,'episodes':row,'humanApproval':'HUMAN_REVIEW_PENDING','autoPublishAllowed':False}
    args.output.parent.mkdir(parents=True,exist_ok=True)
    save(args.output,result)
    print({k:v['status'] for k,v in row.items()},flush=True)
if __name__=='__main__':main()

