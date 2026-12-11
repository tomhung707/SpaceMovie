export const version = '14b.1-experimental';

const original = 'Animation Studio · original procedural vector artwork';
const adapted = 'Animation Studio · Phase 14A film projection and artwork, adapted with the studio’s internal assets';
const family = (id, name, geometry, material, viewpoints, anchors, parameters, range, provenance = original) => ({
  id,name,geometry,material,viewpoints,anchors,parameters,scaleRange:range,
  coordinates:'Local centered shape. Projects from a named world anchor or is rendered as an identified diagram.',
  lod:'Point under 3 px, silhouette under 28 px, detail at 28 px and above. Environment variants use their stated horizon or field.',
  motions:['orbit-drift','parallax-slide','focus-transfer'],
  license:'ORIGINAL-INTERNAL', provenance, preview:`gallery/${id}.webp`,
  validation:'registry.test.mjs enumerates IDs and validates that the gallery specimen renders finite geometry.',version,
});
const sphere = ['orbital','surface-limb','detail'];
const diagram = ['diagram','front','detail'];
const field = ['orbital','fly-through','overview'];
const range = '1 px point to 520 px subject radius in the review viewport';
const solid = (id,name,geometry,palette,views=sphere,source=original) =>
  family(id,name,geometry,palette,views,['center','limb','focus'],['radius','lighting','density','phase'],range,source);

export const assets = {
  celestial: [
    solid('earth','Trái Đất','Sphere limb and continent polygon projection','deep ocean, mint land and blue air',sphere,adapted),
    solid('moon','Mặt Trăng','Craters with paired rims and ray ejecta','pale slate with sea patches'),
    solid('sun','Mặt Trời','Layered photosphere with looping prominences','warm plasma and gold-white core'),
    solid('jupiter','Sao Mộc','Latitude-dependent clouds and an offset storm vortex','amber, cream and coral cloud bands'),
    solid('saturn','Sao Thổ','Banded giant with six ordered annulus lanes','gold haze, ice bands and a dark gap'),
    solid('rocky-planet','Hành tinh đá','Angular regional plains with raised ridge paths','dried clay, copper and umber'),
    solid('ice-giant','Hành tinh băng','Oblique narrow arcs with blue latitude haze','cyan ice clouds and azure twilight'),
    solid('asteroid','Tiểu hành tinh','Seeded faceted polygon with interior planes','slate, rust, limestone',field),
    solid('comet','Sao chổi','Nucleus, antisolar ion tail and curved dust fan','icy teal core, white dust',field),
    solid('black-hole','Hố đen','Shadow and bent luminous arcs around a projected disk','black center, amber and white arcs',diagram),
    solid('accretion-disk','Đĩa bồi tụ','Projected emissive rings with approaching side highlight','hot ochre, rust and filament white',field),
    solid('pulsar','Sao neutron đang quay','Compact star with two counter-directed beams','white core with violet lighthouse beams',field),
    solid('spiral-galaxy','Thiên hà xoắn','Seeded logarithmic star arms and a dense bulge','lavender arms, broad golden center',field),
    solid('elliptical-galaxy','Thiên hà elip','Ellipsoid of dense stars with a diffuse outer envelope','warm gold through dusty rose',field),
    solid('diffuse-nebula','Tinh vân','Several translucent curved emission lobes and dark gas pillars','teal, magenta and violet',field),
  ],
  environment: [
    solid('deep-space','Không gian sâu','Far shell and three drifting angular layers','indigo black with cold stars',field),
    solid('ring-particle-field','Thể tích hạt vành','Depth-ordered faceted fragments around a ring anchor','ice, coral and muted teal',field,adapted),
    solid('coastal-lookout','Bờ biển ngắm trời','Spherical horizon with near railing, water and ridge parallax','blue-green foreground and midnight sky',sphere,adapted),
    solid('gas-stream','Dòng vật chất nóng','Splayed luminous paths with thin dust streaks along the flow','amber lane, black space and teal trace',field),
    solid('tidal-lab','Sơ đồ lực thủy triều','Comparison stage with aligned local frame and force arrows','dim cool panel, amber directional marks',diagram),
    solid('solar-system-map','Không gian quanh Hệ Mặt Trời','Oblique orbital stack with near and far paths','muted blue tracks with warm solar key',field),
    solid('galactic-neighborhood','Vùng lân cận Ngân Hà','Projected stars in a dust field with highlighted endpoints','lavender and neutral stars',field),
    solid('cosmic-web','Mạng thiên hà','Clusters along seeded filament network with dark voids','violet void and mint-blue filaments',field),
  ],
  prop: [
    solid('observer-marker','Điểm quan sát','Target lock rings, aperture and direction wedge','mint and warm gold',diagram),
    solid('light-probe','Tín hiệu ánh sáng','Pulse core, segmented trailing wavelet','cyan or red by spectral state',diagram),
    solid('range-ruler','Thước khoảng cách','Fixed orthographic bar and proportionally spaced ticks','pale blue and white',diagram),
    solid('twin-clock','Đồng hồ đối chiếu','Two clock faces with independently driven hands','cool steel and warm hand paint',diagram),
    solid('traveler','Người rơi','Readable anatomical silhouette with axial stretch points','pale aqua silhouette',diagram),
    solid('sightline','Tia ngắm','Dashed direction line and occluded segment','bright line with interrupted amber portion',diagram),
    solid('cutaway-window','Ô so sánh','Paired clipped circles showing previous sightlines','blue-black plate with cool rim',diagram),
    solid('signal-receiver','Máy thu tín hiệu','Dish, narrow aperture and support triangle','cool slate casing and mint aperture',diagram),
  ],
  vfx: [
    solid('orbital-plane','Mặt phẳng quỹ đạo','Projected annular segments with front/back ordering','cold tracks or granular warm lanes',field,adapted),
    solid('ring-shadow','Bóng vành','Directional ray-plane intersection and spherical shadow band','natural lower day value',sphere,adapted),
    solid('occlusion-cut','Che khuất chân trời','Analytic intersection of sight ray with central sphere','amber and pale visibility segments',diagram,adapted),
    solid('projection-lensing','Cung ánh sáng bị uốn','Asymmetric illustrative arcs bordering the hole shadow','orange-gold and icy accent',diagram),
    solid('redshift-pulses','Xung dịch đỏ','Successively wider, dimmer pulses with spaced arrival','white through warm red',diagram),
    solid('tidal-stretch','Lực thủy triều','Differential vectors and stretch pose around a common axis','gold comparison arrows',diagram),
    solid('horizon-boundary','Chân trời sự kiện','Thin interrupted boundary in the diagram plane','cool gold dashed boundary',diagram),
    solid('causal-cones','Nón ánh sáng','Two triangular cones narrowing across the schematic boundary','cool outbound and warm inward directions',diagram),
    solid('space-expansion','Giãn nở không gian','Propagating pulse over spreading comoving grid points','teal grid and warm tracer',diagram),
    solid('light-propagation','Truyền sáng','Guided wave packet along an explicit endpoint pair','gold photons and cold range guide',diagram),
    solid('observation-horizon','Ranh giới quan sát','Section of the same galaxy field clipped by an observation volume','soft turquoise and distant violet',field),
  ],
};

const entry = (id,purpose) => ({id,purpose,version,preview:`gallery/${id}.webp`,license:'ORIGINAL-INTERNAL'});
const list = (items) => Object.entries(items).map(([id,purpose])=>entry(id,purpose));
export const motion = {
  primitives:list({'orbit-drift':'Change the projected opening angle around an object.','parallax-slide':'Separate foreground and far angular motion.',
    'focus-transfer':'Shift the lens target while retaining world orientation.','particle-shear':'Separate nearby grains while tracking the same ring volume.',
    'pulse-travel':'Move a discrete signal between defined emit and receive points.','pulse-stretch':'Increase signal separation and reduce apparent frequency.',
    'tide-stretch':'Scale the subject along the radial axis while retaining orientation.','solar-elevation':'Move the projected season shadow via directional light.',
    'ground-meridian':'Keep the local horizon and move north from the same ring plane.', 'galaxy-arms':'Carry stars on a deterministic spiral path.',
    'grid-expand':'Move plotted galaxies apart on an expanding reference grid.','viewport-clamp':'Keep a tracked character inside screen-safe margins.',
    'reveal-wave':'Open a radial aperture tied to a subject anchor.','near-sweep':'Pass a near object across the edge as a transition.'}),
  cameras:list({'establish-orbit':'Rise above a plane to explain its shape.', 'target-arc':'Orbit a stable target along an explanatory arc.',
    'dolly-log':'Change observer range logarithmically.','object-track':'Follow a moving world anchor.','plane-cross':'Reveal front, edge and underside in one route.',
    'surface-descent':'Approach an actual point on a sphere and adopt its local basis.','surface-look':'Observe the sky from a latitude and azimuth.',
    'nested-reveal':'Change coordinate frame while sharing a registered target.','receiver-pov':'Reveal the spatial relationship from an observer at distance.',
    'radial-tide-study':'Hold a section while comparing differential radial force.','roll-dive':'Use eased roll through a spatial descent.',
    'tracked-pullback':'Keep a visible anchor while expanding the field.'}),
  transitions:list({'annulus-aperture':'Pass through an aperture fixed to the same ring location.',
    'atmospheric-limb':'Use the planet edge as the view crosses to a surface basis.', 'plane-turn':'Use band geometry itself as the continuity mark.',
    'spatial-match':'Retain a common center while the next coordinate scale opens.', 'near-occultation':'Let a nearby shape cover the cut.',
    'sightline-reprise':'Revisit projected ground views through two windows.', 'orbit-to-diagram':'Match the live object’s center to a schematic comparison.',
    'pulse-match':'Continue the same wave direction into the next scene.', 'dark-boundary':'Use the dark core to make a change of POV legible.',
    'continuity-cut':'Cut on a spoken beat with a visible semantic anchor.'}),
  typography:list({'hook-director':'Reuse v1.1 phrase choreography and gold emphasis.', 'word-wipe':'Reveal a short editorial phrase left-to-right.',
    'masked-rise':'Raise a label from its own baseline.', 'anchored-mark':'Attach the label to a projected spatial point.',
    'metric-settle':'Present a measured magnitude with a stable dwell.', 'comparison-label':'Introduce two labels across a shared baseline.',
    'crescendo-type':'Scale a short emphasis word before its hold.', 'caption-karaoke':'Reuse the unchanged Studio karaoke component.',
    'safe-phrase':'Preserve source phrase ranges where available.', 'outro-bind':'Return to the key answer and hold it near the original host.'}),
};

// Shot IDs match the audio donor beats. Presets support more than one editorial choice per beat.
export const shotChoices = {
  rings:[['orbital-establish','ring-edge-hook'],['grain-dive','grain-follow'],['plane-cross','annulus-orbit'],
    ['equator-pov','equator-descent'],['midlat-pov','midlat-track'],['horizon-check','horizon-compare'],
    ['seasonal-shadow','shadow-trace'],['return-sightlines','orbit-payoff']],
  hole:[['hole-establish','infall-hook'],['receiver-view','redshift-study'],['traveler-view','horizon-dive'],
    ['one-way-section','boundary-pov'],['tidal-section','tide-follow'],['mass-comparison','mass-distance'],['hole-payoff','causal-payoff']],
  universe:[['scale-hook','range-question'],['sunlight-follow','solar-journey'],['stellar-range','signal-journey'],
    ['galactic-pullback','spiral-reveal'],['expand-grid','expansion-trace'],['observable-volume','cosmic-payoff']],
};

export const compositions = list({'orbital-establish':'World silhouette to face relationship.', 'detail-aperture':'Original space persists into a close sample.',
  'surface-pov':'Observer scale and horizon in one composition.', 'projection-comparison':'Two registered views expose what changes.',
  'receiver-and-signal':'Time and color from a distant observer.', 'first-person-dive':'World-relative movement toward a boundary.',
  'radial-section':'Stable axis for physically unequal vectors.', 'nested-scale-journey':'Continuous scale with semantic level changes.',
  'propagating-grid':'Motion of light and spatial expansion made distinct.', 'visual-payoff':'Compose the mechanism and answer in the same frame.'});
