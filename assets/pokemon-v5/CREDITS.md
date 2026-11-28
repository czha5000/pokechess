# Pokémon model replacements — 2026-11-28

- Zapdos (145), Golem (76): https://github.com/Pokemon-3D-api/assets/tree/429de1288cea0d43f5b4f56305d2276e94239d65/models/opt/regular . Unmodified downloaded GLBs. Existing skeletons and skin weights, but no animation clips supplied. Do not label these as animated.
- Arcanine: https://www.nostalgia64.com/assets/pokemon-champions/models/arcanine/ . Download: https://cdn.nostalgia64.xyz/assets/pokemon-champions/models/Arcanine.glb
- Zoroark: https://www.nostalgia64.com/assets/pokemon-champions/models/zoroark/ . Download: https://cdn.nostalgia64.xyz/assets/pokemon-champions/models/Zoroark.glb
- Arcanine / Zoroark browser copies keep Battle Idle, Attack 1, Ranged Attack 1, Damage 1, Down. Meshes, skeletons, textures and animation samples unchanged; unused animation buffers removed. Original downloads, repeatable conversion scripts and SHA256 manifests: `art-pipeline/external/pokemon-models-v5/`.
- Pokémon characters and original game assets remain their respective owners' intellectual property. These sources do not establish a commercial redistribution license.

Legacy gameplay kind keys are retained for save compatibility: bird=Zapdos, badger=Golem, raider=Zoroark, brute=Arcanine, archer=Gengar. Summoned wolf uses Arcanine; lure uses a Gengar shadow substitute. Procedural non-Pokémon creature meshes have been removed from both 3D battle renderers.

## Animation status

Existing imported attack, ranged attack, idle and down clips are reused. Damage 1 is now triggered by health loss / hit flash, without changing gameplay. Shield expenditure or natural decay must not trigger it. Bulbasaur already has locomotion; Eevee has only an unsuitable showcase action; Squirtle, Zapdos and Golem have no supplied battle clips. Other species still lack real walk cycles. These remain explicit work, not an idle-loop substitute for locomotion.

## New animation intent — approved 2026-11-28

Eevee: gather weight, alternating four-foot run with ear/tail follow-through, settle into idle; loop. Squirtle and Golem: weight shift into short alternating steps, grounded foot contact, settle; loop. Zapdos: wings lift, sweep down with slight body lag, recover; hovering loop. Pikachu: lean into light alternating steps, tail counterbalance, settle; loop. Gengar: lean and glide with hand/body follow-through, return to hover; loop. Charizard: heavy alternating steps with tail counterbalance, settle; loop. Missing attacks: brief windup, species-appropriate release, recover; one-shot. Missing hurt: short recoil and recovery; one-shot. Missing down: lose balance, settle on ground, hold; one-shot.

User confirmed the preceding intent with “继续一直补充”. The completed supplement is version pokemon-v6; this v5 directory remains an unchanged source model snapshot.
