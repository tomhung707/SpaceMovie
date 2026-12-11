"""Run a bounded, measured 14D stage using the production trial's existing renderer."""

import os
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
STUDIO = ROOT.parents[1]
CACHE = STUDIO / '.cache/phase14d-run'
OUT = STUDIO / 'out/phase14d-review'
PRIOR = STUDIO / 'out/phase14c-worktree'
PREVIEWS = STUDIO / 'out/phase14c-review'
os.environ.setdefault('PHASE_SCENE_CACHE', str(CACHE))


def run(name, timeout, argv, output=OUT):
    sys.path.insert(0, str(HERE.parent / 'phase14c'))
    os.environ['PHASE_SCENE_CACHE'] = str(CACHE)
    os.environ['PHASE_SCENE_BROWSER_ROOT'] = str(HERE)
    os.environ['PHASE14C_OUT'] = str(output)
    os.environ['PHASE14C_WEB'] = str(CACHE / ('web-' + name))
    from measure import measured
    return measured(name, timeout, list(map(str, argv)))


if __name__ == '__main__':
    command, *args = sys.argv[1:]
    CACHE.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    if command == 'reel':
        if run('reel-data', 30, ['node', HERE / 'reel-scenes.mjs', CACHE]):
            raise SystemExit(1)
        args = ['render', CACHE / 'reel-spec.json', CACHE / 'reel-timeline.json', 'cinematic-test-reel']
        raise SystemExit(run('reel-render', 330, ['node', HERE.parent / 'phase14c/studio.mjs', *args]))
    if command == 'render':
        stage, spec, timeline, name, *extra = args
        raise SystemExit(run(stage, 420, ['node', HERE.parent / 'phase14c/studio.mjs', 'render', spec, timeline, name, *extra]))
    if command == 'measure':
        stage, limit, *argv = args
        raise SystemExit(run(stage, int(limit), argv))
    raise SystemExit(f'Unknown command {command}')
