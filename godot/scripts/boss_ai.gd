extends CharacterBody3D
class_name BossAI

## Multi-phase anime boss AI for Godot 4.8.
## Auto-loads all exported character .glb models from res://assets/models/characters/.
## Includes Heath Grice's 3-stage Saussy showdown (Sea Dragon's Nest + Clockwork Blizzard)
## and Mars's Fire Recovery Magic: Phoenix Feathers revival twist!

const MagicBoltScene = preload("res://scripts/magic_bolt.gd")

@export var player_node: Node3D
@export var arena_node: Node3D

var visual: Node3D
var cast_cd: float = 1.4
var strafe_cd: float = 2.0
var target_x: float = 0.0
var mars_revived: bool = false
var noelle_dome_triggered: bool = false
var clockwork_triggered: bool = false

func _ready() -> void:
	var col: CollisionShape3D = CollisionShape3D.new()
	var cap: CapsuleShape3D = CapsuleShape3D.new()
	cap.radius = 0.52
	cap.height = 1.9
	col.shape = cap
	col.position.y = 0.95
	add_child(col)

	visual = Node3D.new()
	add_child(visual)
	load_boss_model(GameState.boss_id)

func load_boss_model(boss_id: String) -> void:
	for child: Node in visual.get_children():
		child.queue_free()

	mars_revived = false
	noelle_dome_triggered = false
	clockwork_triggered = false
	cast_cd = 1.25

	var glb_path: String = "res://assets/models/characters/%s.glb" % boss_id
	if ResourceLoader.exists(glb_path):
		var packed: PackedScene = load(glb_path) as PackedScene
		if packed != null:
			var inst: Node3D = packed.instantiate() as Node3D
			if inst != null:
				inst.rotation.y = PI
				visual.add_child(inst)
				return

	var col_map: Dictionary = {
		"heath": Color(0.435, 0.847, 1.0, 1.0),
		"magna": Color(1.0, 0.42, 0.208, 1.0),
		"sekke": Color(0.494, 0.608, 0.392, 1.0),
		"lotus": Color(0.486, 0.408, 0.651, 1.0),
		"mars": Color(0.239, 0.886, 1.0, 1.0),
		"yami": Color(0.541, 0.298, 1.0, 1.0),
	}
	var body: MeshInstance3D = MeshInstance3D.new()
	var bm: BoxMesh = BoxMesh.new()
	bm.size = Vector3(0.84, 1.85, 0.55)
	body.mesh = bm
	body.position.y = 0.95
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.albedo_color = col_map.get(boss_id, Color(0.753, 0.502, 1.0, 1.0)) as Color
	mat.roughness = 0.55
	body.material_override = mat
	visual.add_child(body)

func _physics_process(delta: float) -> void:
	if player_node == null or GameState.boss_hp <= 0.0:
		return

	strafe_cd -= delta
	if strafe_cd <= 0.0:
		strafe_cd = 2.0
		target_x = clampf(player_node.global_position.x + randf_range(-4.5, 4.5), -6.5, 6.5)
	global_position.x = lerp(global_position.x, target_x, 2.5 * delta)
	visual.position.y = sin(float(Time.get_ticks_msec()) * 0.005) * 0.05

	var look_pos: Vector3 = Vector3(player_node.global_position.x, global_position.y, player_node.global_position.z)
	if global_position.distance_to(look_pos) > 0.2:
		look_at(look_pos, Vector3.UP)

	cast_cd -= delta
	if cast_cd <= 0.0:
		_cast_next_spell()

func _cast_next_spell() -> void:
	var kit_id: String = GameState.boss_id
	var spell: Dictionary = SpellRegistry.pick_spell(kit_id, GameState.boss_hp, GameState.boss_phase)
	if spell.is_empty():
		cast_cd = 1.6
		return

	var kit: Dictionary = SpellRegistry.kits[kit_id] as Dictionary
	GameState.emit_shout(str(kit["name"]), str(kit["attribute"]), str(spell["name"]), str(kit["color"]), false)

	var base_dir: Vector3 = (player_node.global_position - global_position).normalized()
	base_dir.y = 0.0
	var bolts_list: Array = spell.get("bolts", []) as Array
	for raw_entry in bolts_list:
		var entry: Array = raw_entry as Array
		var kind: String = str(entry[0])
		var raw_ang = entry[1]
		var ang: float = 0.0
		if raw_ang is String:
			if str(raw_ang) == "rand":
				ang = randf_range(-0.22, 0.22)
			else:
				ang = 0.24 if randf() > 0.5 else -0.24
		else:
			ang = float(raw_ang)

		var bolt: Area3D = MagicBoltScene.new()
		bolt.add_to_group("magic_bolts")
		bolt.set("kind", kind)
		bolt.set("speed", 11.2 if GameState.boss_phase < 2 else 12.6)
		bolt.set("turn_rate", 1.4)
		bolt.set("damage", 7.5 if GameState.boss_phase >= 2 else 9.0)
		bolt.set("caster_node", self)
		bolt.set("target_node", player_node)
		var dir: Vector3 = base_dir.rotated(Vector3.UP, ang).normalized()
		bolt.set("direction", dir)
		var spawn_pos: Vector3 = global_position + Vector3(0.0, 1.25, 0.0) + dir * 1.1
		get_parent().add_child(bolt)
		bolt.global_position = spawn_pos

	cast_cd = float(spell.get("cooldown", kit["base_cooldown"]))

func take_damage(amount: float) -> void:
	if GameState.boss_hp <= 0.0:
		return
	GameState.boss_hp = maxf(0.0, GameState.boss_hp - amount)
	_check_phase_triggers()
	GameState.hud_updated.emit()

func _check_phase_triggers() -> void:
	if GameState.boss_id == "heath":
		if not noelle_dome_triggered and GameState.boss_hp <= 68.0:
			noelle_dome_triggered = true
			GameState.boss_phase = 2
			GameState.boss_title = "Ice Magic - Blizzard"
			if arena_node != null and arena_node.has_method("show_sea_dragon_nest"):
				arena_node.call("show_sea_dragon_nest", true)
			GameState.emit_shout("Noelle", "Water Creation Magic", "Sea Dragon's Nest!", "#3bb8ff", true)
			GameState.dialogue_requested.emit("Noelle", "Water Creation Magic... Sea Dragon's Nest! I will protect these people!")
		elif not clockwork_triggered and GameState.boss_hp <= 34.0:
			clockwork_triggered = true
			GameState.boss_phase = 3
			GameState.boss_title = "Ice Magic - Final Clockwork"
			GameState.dialogue_requested.emit("Heath Grice", "Impossible... we are three seconds behind schedule! Endless Ice Spears!")
		elif GameState.boss_hp <= 0.0:
			GameState.saussy_mist_cleared = true
			if arena_node != null and arena_node.has_method("set_mist_cleared"):
				arena_node.call("set_mist_cleared", true)
			GameState.banner_shown.emit("SAUSSY VILLAGE SAVED!")
			GameState.dialogue_requested.emit("Magna", "We did it!! Wait till Captain Yami hears how awesome we were - now let's eat that roasted boar!")
			GameState.save_game()
	elif GameState.boss_id == "mars":
		if not mars_revived and GameState.boss_hp <= 22.0:
			mars_revived = true
			GameState.boss_phase = 3
			GameState.boss_hp = 44.0
			GameState.boss_title = "Phoenix & Crystal - Final"
			GameState.emit_shout("Mars", "Fire Recovery Magic", "Phoenix Feathers!", "#ff7645", false)
			GameState.dialogue_requested.emit("Mars", "Fire Recovery Magic: Phoenix Feathers! I will NOT be discarded!!")
		elif GameState.boss_hp <= 0.0:
			GameState.banner_shown.emit("DUNGEON CONQUERED!")
	elif GameState.boss_hp <= 0.0:
		GameState.banner_shown.emit("%s DEFEATED!" % GameState.boss_name)
