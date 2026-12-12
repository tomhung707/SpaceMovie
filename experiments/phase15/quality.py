"""Write timestamped observations reviewed against the decoded picture sequence."""
from prepare import HERE, REVIEW
from review import save
import shutil

def report():
    findings={
     'galaxies':{'review':'PASS_WITH_WARNINGS','samples':[
         ['0.00–5.13','Two galactic centers are separated at the opening and approach as the lens closes in.'],
         ['5.13–12.10','Matched opposing star paths cross; the four highlighted stars are diagram markers.'],
         ['13.60–23.93','A tidal stream stretches beyond the disk. The gas filaments merge toward a distinct bright knot.'],
         ['28.77–39.47','The star-forming knot resolves into several bright concentrations. The merged outline is conditional.']],
         'warnings':['Two arms in the more distant disk are still less legible at very small playback size.']},
     'mars':{'review':'PASS_WITH_WARNINGS','samples':[
         ['5.37–11.57','A dark rock appears under ochre dust as the camera changes angle.'],
         ['11.60–17.70','The reddish coating is visible from both ends of the path. The leader points at the reddish edge.'],
         ['17.73–23.97','Three instances of the abraded grain are carried above the dune.'],
         ['25.67–37.37','The reflection comparison returns to the full red globe.']],
         'warnings':['The terrain slab and fractured grain are qualitative illustrations. Real dust is compositionally mixed.']},
     'supernova':{'review':'PASS_WITH_WARNINGS','samples':[
         ['7.30–14.70','The bright central object compresses and expanding ejecta fill its surroundings.'],
         ['14.73–21.67','The two distances share a source. Wave rings illustrate spread without calibrated exposure.'],
         ['21.70–29.70','The limb hugs the globe as the camera moves. Cyan atmospheric emphasis decreases at the ozone cue.'],
         ['29.73–37.83','Solar UV travels from the Sun to Earth in a separate shot.']],
         'warnings':['The thin limb is exaggerated for display. The scenario has no universal safe distance.']},
     'zoom-focus':{'review':'OBSERVED','samples':[['0.12–15.9','Optical and dolly recipes show different depth relationships. Abrupt approaches are intentional in the snap group.']]},
     'zoom-spatial':{'review':'OBSERVED','samples':[['0.00–23.47','Layered parallax shifts along motion. Earth replaces the lunar placeholder in atmospheric descent.']]},
     'zoom-semantic':{'review':'OBSERVED','samples':[['0.30–7.10','Moon, comet and asteroid reveal actual surface detail at closer range.'],['12.10–16.87','Surface and cross-section geometry change at registered layers.'],['19.17–25.87','Large-scale translations use authored hierarchies and illustrative scale bridges.']]},
     'zoom-transition':{'review':'OBSERVED','samples':[['0.15–22.0','Transition exposures are intentional near frame edges. The contact sheet samples both sides of the cut.']]},
     'advanced-zoom-reel':{'review':'OBSERVED','samples':[['0.00–end','Combination reel uses the same validated camera recipe families.']]},
     'cinematic-camera-reel':{'review':'OBSERVED','samples':[['0.00–end','World formations and camera framing set alternate foreground and reveal paths.']]},
     'motion-motion-reel':{'review':'OBSERVED','samples':[['0.23–28.7','Trajectory, emitter motion and scale respond to deterministic time parameters.']]},
     'character-motion-reel':{'review':'PASS_WITH_WARNINGS','samples':[
         ['0.23–3.40','Walk and run use projected travel and foot swing. The running silhouette grazes the edge during entry.'],
         ['7.43–16.00','Telescope, magnifier, ruler, pointer and notebook follow the relevant hand.'],
         ['21.83–25.00','EVA visor and scan gestures preserve the gold crown and T. Full suit and immersive POV remain partial.']]},
     'reuse-proof':{'review':'OBSERVED','samples':[['0.00–end','Same abraded grain asset ID used in an independent material-comparison scene.']]}}
    save(REVIEW/'CREATIVE_QA.json',{'reviewStatus':'HUMAN_REVIEW_PENDING',
       'method':'Entire MP4 decoded and checked for stream errors. Timestamped RGB samples and frame-change metrics. Readable voice and pacing still need a human playback pass. Phase 14D comparison is visual and qualitative.',
       'benchmarkGate':'PASS_WITH_WARNINGS','audioAlignment':'AUDIO_QA_INCOMPLETE','clips':findings,
       'baseline':'Phase 14D retained the same renderer, star-field treatment, camera projection and TomHưng rig. Visual samples are not a blind preference test.',
       'model':'Current session used frame and audio signal analysis. Native video perception and human listening were unavailable.'})
    shutil.copy2(HERE/'SKILL.md',REVIEW/'SKILL.md')
    shutil.copy2(HERE/'cinematography/ZOOM_RESEARCH.md',REVIEW/'zoom-research.md')

if __name__=='__main__':
    report()

