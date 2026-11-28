# Pokémon animation supplement v6 — 2026-11-28

Original models, textures, rig hierarchy and weights are unchanged. Sources and ownership remain as documented in `../3d-v23/CREDITS.txt`, `../3d-v25/CREDITS.txt`, `../3d-v27/CREDITS.txt`, and `../pokemon-v5/CREDITS.md`. Additional animation does not change the original asset licenses.

New authored content:
- Eevee, Squirtle, Zapdos, Golem: Battle Idle, Walk, Attack 1, Ranged Attack 1, Damage 1, Down.
- Pikachu, Gengar, Charizard, Arcanine, Zoroark: Walk; existing battle clips retained, with Down truncated at the stable fallen pose to remove its source get-up section.
- Bulbasaur: Damage 1; all nine existing clips retained.
- Grounding parent channels correct visible contact for ground locomotion and falls. Flying and hovering movement preserve elevation.

Authoring: `art-pipeline/scripts/browser_animation_v6.py`, using existing joint transforms and two-bone foot placement; `browser_animation_ground.cjs` applies measured contact correction. Exact original vertex/image/skin bytes remain in the GLB. The imported editable Blender versions are in `art-pipeline/output/browser-pokemon-v6/<species>/`; each contains the game-delivered clips. No UE or FBX integration.

Replayable preview: `pokemon-animation-preview.html`. Normal-speed recording and three rounds of view evidence: `reviews/pokemon-v6/`.

The local battle entries use this version; no online release was performed by this change. Internal asset/playback checks do not substitute for the user's final visual acceptance.
