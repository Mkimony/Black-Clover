# Clover Chronicle 3D — Godot 4.8 Project (Plug & Play)

This folder is a **self-contained, plug-and-play Godot 4.8** project with **44 binary `.glb` 3D models** (~15 MB total, embedded PNG textures) bundled directly inside `assets/models/`.

## Open & Play Immediately

1. Open **Godot 4.8** → **Import** → select `godot/project.godot`.
2. Wait a few seconds while Godot automatically imports the 44 `.glb` models in `assets/models/`.
3. Press **Play (F5)**!
   - Starts right into **Asta vs. Heath Grice** inside **Saussy Village**, assembled directly from the real exported `saussy_elder_lodge.glb`, `saussy_cottage.glb`, `saussy_well.glb`, `saussy_roasting_pit.glb`, `heath_ice_spires.glb`, and `sea_dragon_dome.glb` models.
   - Switch instantly between **Saussy Village**, **Colosseum**, **Hage Village**, **Royal Capital**, **Black Bulls Exterior**, and **Dungeon**, or click **All 44 Models** to orbit and inspect every character, building, and prop in 3D.

## Bundled 3D Assets (`assets/models/` — 44 `.glb` files, ~15 MB)

See `assets/models/manifest.json` for exact triangle counts, dimensions, and file sizes.

- **Characters (`assets/models/characters/` — 20):**
  `asta`, `yuno`, `revchi`, `sekke`, `salim`, `yami`, `magna`, `noelle`, `luck`, `vanessa`, `finral`, `heath`, `lotus`, `mars`, `klaus`, `mimosa`, `orsi`, `nash`, `lily`, `tower_master`
- **Standalone Buildings & Landmarks (`assets/models/buildings/` — 17):**
  `saussy_elder_lodge`, `saussy_cottage`, `saussy_well`, `saussy_roasting_pit`, `grimoire_tower`, `demon_skull`, `hage_windmill`, `hage_church`, `hage_well`, `capital_clocktower`, `capital_fountain`, `capital_cathedral`, `capital_rotunda`, `capital_windmill`, `capital_barracks`, `capital_gate`, `dungeon_vault`
- **Props & Weapons (`assets/models/props/` — 7):**
  `demon_slayer_sword`, `demon_dweller_sword`, `nero_bird`, `five_leaf_grimoire`, `four_leaf_grimoire`, `sea_dragon_dome`, `heath_ice_spires`

## Optional: Exporting Full Single-Mesh Arenas Locally

The massive full-map arena `.glb` files were excluded from the bundled workspace so the online project stays lightweight (~15 MB instead of ~91 MB). All scenes already assemble automatically from the real standalone building `.glb`s above. If you want the single-mesh arena files locally on your PC, run:

```bash
npx tsx scripts/export-godot-assets.ts
```

Or download individual arenas from the web game's Pause menu (**P** → **Export 3D Models (.glb) for Godot 4.8**) and drop them into `godot/assets/models/arenas/`.

## Controls

| Action | Keys |
| --- | --- |
| Move | `WASD` / Arrow keys |
| Sprint | Hold `Shift` |
| 3-Hit Slash Combo | `Enter` / Left Click |
| Block / Perfect Parry | Hold `F` / Right Click |
| Dodge (i-frames) | `Space` |
| Anti-Magic Slash Wave | `Q` |
| Bull Thrust Dash | `R` |
| Switch Sword (Slayer / Dweller) | `V` / `Tab` |
| Orbit Showcase Camera | Left-drag / Scroll / `←` `→` |
