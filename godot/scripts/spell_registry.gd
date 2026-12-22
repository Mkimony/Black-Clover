extends Node

## Direct GDScript port of src/game/spells.ts — every character's canon magic attribute & spells.

var kits: Dictionary = {
	"revchi": {
		"name": "Revchi",
		"attribute": "Chain Magic",
		"color": "#9ca6b8",
		"base_cooldown": 1.62,
		"spells": [
			{"name": "Chain Magic: Steel Chain Bind!", "bolts": [["chain", 0.0]]},
			{"name": "Chain Magic: Twin Whip Lance!", "bolts": [["chain", -0.18], ["chain", 0.18]]},
			{"name": "Chain Magic: Dance of the Viper!", "hp_below": 60.0, "bolts": [["chain", -0.25], ["chain", 0.0], ["chain", 0.25]]},
		],
	},
	"yuno": {
		"name": "Yuno",
		"attribute": "Wind Magic",
		"color": "#4ce6a6",
		"base_cooldown": 1.48,
		"spells": [
			{"name": "Wind Creation Magic: Towering Tornado!", "bolts": [["wind", -0.18], ["wind", 0.18]]},
			{"name": "Wind Magic: Crescent Kamaitachi!", "bolts": [["wind", "rand"]]},
			{"name": "Wind Creation Magic: Spirit of Zephyr!", "hp_below": 60.0, "bolts": [["wind", -0.26], ["wind", 0.0], ["wind", 0.26]]},
		],
	},
	"magna": {
		"name": "Magna",
		"attribute": "Fire Magic",
		"color": "#ff6b35",
		"base_cooldown": 1.52,
		"spells": [
			{"name": "Fire Magic: Exploding Fireball!", "bolts": [["fire", 0.0]]},
			{"name": "Fire Magic: Vanishing Fireball!", "bolts": [["fire", "rand_side"]]},
			{"name": "Fire Magic: Flame Roar Drive!", "bolts": [["fire", -0.14], ["fire", 0.14]]},
			{"name": "Fire Magic: Prison Fireball Volley!", "hp_below": 62.0, "bolts": [["fire", -0.24], ["fire", 0.0], ["fire", 0.24]]},
			{"name": "Fire Magic: Magnum Fireball Barrage!", "hp_below": 42.0, "bolts": [["fire", -0.3], ["fire", -0.1], ["fire", 0.1], ["fire", 0.3]]},
		],
	},
	"heath": {
		"name": "Heath",
		"attribute": "Ice Magic",
		"color": "#7fe4ff",
		"base_cooldown": 1.52,
		"spells": [
			{"name": "Ice Magic: Frost Fang!", "bolts": [["ice", 0.0], ["ice", "rand_side"]]},
			{"name": "Ice Magic: Heavenly Ice Spears!", "cooldown": 1.48, "bolts": [["ice", -0.16], ["ice", 0.16]]},
			{"name": "Ice Magic: Mist Needle Volley!", "phase": 1, "bolts": [["ice", -0.22], ["ice", 0.22]]},
			{"name": "Ice Magic: Freezing Mist Barrage!", "phase": 2, "cooldown": 1.62, "bolts": [["ice", -0.26], ["ice", 0.0], ["ice", 0.26]]},
			{"name": "Ice Magic: Endless Ice Spears!", "phase": 3, "cooldown": 1.68, "bolts": [["ice", -0.32], ["ice", -0.11], ["ice", 0.11], ["ice", 0.32]]},
			{"name": "Ice Magic: Absolute Clockwork Hail!", "phase": 3, "cooldown": 1.64, "bolts": [["ice", -0.28], ["ice", 0.0], ["ice", 0.28]]},
		],
	},
	"sekke": {
		"name": "Sekke",
		"attribute": "Bronze Creation Magic",
		"color": "#c9833d",
		"base_cooldown": 1.75,
		"spells": [
			{"name": "Bronze Creation Magic: Sekke Magnum Cannonball!", "bolts": [["bronze", 0.0]]},
			{"name": "Bronze Creation Magic: Twin Magnum Cannonball!", "hp_below": 65.0, "bolts": [["bronze", -0.2], ["bronze", 0.2]]},
			{"name": "Bronze Creation Magic: Sekke Lizard Swarm!", "bolts": [["bronze", -0.16], ["bronze", 0.16]]},
		],
	},
	"lotus": {
		"name": "Lotus",
		"attribute": "Smoke Magic",
		"color": "#b8a4d4",
		"base_cooldown": 1.58,
		"spells": [
			{"name": "Smoke Magic: Fallen Smoky Prison!", "bolts": [["smoke", -0.22], ["smoke", 0.22]]},
			{"name": "Smoke Magic: King of the Fallen!", "bolts": [["smoke", -0.28], ["smoke", 0.0], ["smoke", 0.28]]},
			{"name": "Smoke Magic: Smoke Veil Blade!", "bolts": [["smoke", "rand"]]},
			{"name": "Smoke Magic: Cursed Smoke Mirage!", "hp_below": 55.0, "bolts": [["smoke", -0.3], ["smoke", 0.0], ["smoke", 0.3]]},
		],
	},
	"mars": {
		"name": "Mars",
		"attribute": "Mineral & Fire Magic",
		"color": "#3de2ff",
		"base_cooldown": 1.52,
		"spells": [
			{"name": "Mineral Creation Magic: Talos Lance!", "phase": 1, "bolts": [["crystal", -0.16], ["crystal", 0.16]]},
			{"name": "Mineral Creation Magic: Harpe!", "bolts": [["crystal", 0.0], ["crystal", "rand_side"]]},
			{"name": "Mineral & Fire Magic: Laevateinn!", "phase": 2, "bolts": [["crystal", -0.24], ["fire", 0.0], ["crystal", 0.24]]},
			{"name": "Fire Recovery Magic: Phoenix Feathers!", "phase": 3, "bolts": [["fire", -0.18], ["fire", 0.18]]},
		],
	},
	"yami": {
		"name": "Yami",
		"attribute": "Dark Magic",
		"color": "#8a4cff",
		"base_cooldown": 1.58,
		"spells": [
			{"name": "Dark Magic: Dark Cloaked Avidya Slash!", "bolts": [["dark", "rand"]]},
			{"name": "Dark Magic: Black Moon Eruption!", "bolts": [["dark", "rand_side"]]},
			{"name": "Dark Magic: Dark Cloaked Dimension Slash!", "hp_below": 62.0, "bolts": [["dark", -0.2], ["dark", 0.2]]},
		],
	},
}

func available_spells(kit_id: String, hp: float, phase: int) -> Array:
	if not kits.has(kit_id):
		return []
	var kit: Dictionary = kits[kit_id]
	var all_spells: Array = kit.get("spells", [])
	var out: Array = []
	for entry in all_spells:
		var s: Dictionary = entry
		var ok_hp: bool = true
		if s.has("hp_below"):
			ok_hp = hp <= float(s["hp_below"])
		var ok_phase: bool = true
		if s.has("phase"):
			ok_phase = int(s["phase"]) == phase
		if ok_hp and ok_phase:
			out.append(s)
	if out.is_empty():
		return all_spells
	return out

func pick_spell(kit_id: String, hp: float, phase: int) -> Dictionary:
	var list: Array = available_spells(kit_id, hp, phase)
	if list.is_empty():
		return {}
	return list[randi() % list.size()] as Dictionary
