"""Versioned startup barrier for Phase 22B Native previews."""
from production_v32 import SCRIPTS, TypographyFilmV2

PROFILE = 'phase22b-ready'
IDENTITY_SOURCE = 'phase22b-typography-stage.mjs'


class NativeReadyFilm(TypographyFilmV2):
    def sources(self):
        files = super().sources()
        files[IDENTITY_SOURCE] = files['stage.mjs']
        files['stage.mjs'] = SCRIPTS / 'native-ready-phase22b.mjs'
        return files
