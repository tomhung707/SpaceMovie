# Cinematic Pixel v1

Original internal pixel art drawn from procedural shapes. The sprite rig uses a shared bottom-center pivot, directional silhouettes and a quantized gait. The village uses dirt, the forest uses grass, the inn uses wood and the ruins use stone. Preview all assets in the [Style Explorer](../../../../explorer.html?style=cinematic-pixel-v1).

World units place feet on the X/Z ground plane with positive Y pointing up. The camera generally looks along negative Z. Explicit shot positions override environment and prop slots. Interaction targets resolve by prop instance ID first, then asset ID. The registered anchors are offsets in prop space.

The landscape default uses cinematic captions and a 38° field of view. Preview and final profiles independently control raster scale, shadow maps, atmospheric particles and edge effects. Select the layered renderer in the Explorer to preview the same shot and camera with canvas compositing.
