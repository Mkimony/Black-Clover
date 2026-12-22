extends CharacterBody3D
class_name BossAI

## Multi-phase anime boss AI with full procedural limb animation (RigAnimator),
## spell-casting arm raises, hit flinch feedback, dramatic defeat collapse animation,
## Revchi Chain Magic, Heath's 3-stage Saussy showdown, and Mars's Phoenix revival twist.

const MagicBoltScene = preload("res://scripts/magic_bolt.gd")
const RigAnimatorScript = preload("res://scripts/rig_animator.gd")
const GrimoireScript = preload("res://scripts/grimoire_companion.gd")

@export var player_node: Node3D
@export var arena_node: Node3D

var visual: Node3D
var rig: RefCounted = null
var grimoire: Node3D = null
var cast_cd: float = 1.4
var strafe_cd: float = 2.0
var target_x: float = 0.0
var cast_anim_timer: float = 0.0
var hit_flinch_timer: float = 0.0
var defeated: bool = false
var defeat_timer: float = 0.0
var defeat_signal_sent: bool = false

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

	rig = null
	mars_revived = false
	noelle_dome_triggered = false
	clockwork_triggered = false
	defeated = false
	defeat_timer = 0.0
	defeat_signal_sent = false
	cast_anim_timer = 0.0
	hit_flinch_timer = 0.0
	cast_cd = 1.25
	visual.rotation = Vector3.ZERO
	visual.position = Vector3.ZERO
	GameState.set("boss_is_defeated", false)

	var glb_path: String = "res://assets/models/characters/%s.glb" % boss_id
	if ResourceLoader.exists(glb_path):
		var res: Resource = ResourceLoader.load(glb_path)
		if res is PackedScene:
			var packed: PackedScene = res
			var inst: Node = packed.instantiate()
			if inst is Node3D:
				var boss_mesh: Node3D = inst
				boss_mesh.rotation.y = PI
				visual.add_child(boss_mesh)
				rig = RigAnimatorScript.new()
				rig.call("bind_model", boss_mesh)
				grimoire = GrimoireScript.new()
				grimoire.call("setup", boss_id, 1.0)
				visual.add_child(grimoire)
				return

	var col_map: Dictionary = {
		"revchi": Color(0.62, 0.66, 0.74, 1.0),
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
	var fallback_col: Color = col_map.get(boss_id, Color(0.753, 0.502, 1.0, 1.0))
	mat.albedo_color = fallback_col
	mat.roughness = 0.55
	body.material_override = mat
	visual.add_child(body)

func _physics_process(delta: float) -> void:
	if defeated:
		defeat_timer += delta
		if rig != null:
			rig.call("update_pose", "defeated", delta, defeat_timer, 0, 0.0)
		else:
			var fall: float = clampf(defeat_timer * 1.6, 0.0, 1.0)
			visual.rotation.x = lerp(0.0, -1.48, fall)
		if not defeat_signal_sent and defeat_timer >= 1.15:
			defeat_signal_sent = true
			GameState.call("mark_chapter_cleared")
			var ch_idx: int = int(GameState.get("chapter_index"))
			var chapters: Array = GameState.get("story_chapters")
			var is_story: bool = bool(GameState.get("story_mode"))
			var has_next: bool = is_story and (ch_idx + 1 < chapters.size())
			GameState.boss_defeated.emit(GameState.boss_name, is_story, has_next)
		return

	if player_node == null or GameState.boss_hp <= 0.0:
		return

	cast_anim_timer = maxf(0.0, cast_anim_timer - delta)
	hit_flinch_timer = maxf(0.0, hit_flinch_timer - delta)

	strafe_cd -= delta
	if strafe_cd <= 0.0:
		strafe_cd = 2.0
		target_x = clampf(player_node.global_position.x + randf_range(-4.5, 4.5), -6.5, 6.5)

	var prev_x: float = global_position.x
	global_position.x = lerp(global_position.x, target_x, 2.5 * delta)
	var move_spd: float = absf(global_position.x - prev_x) / maxf(delta, 0.001)

	var look_pos: Vector3 = Vector3(player_node.global_position.x, global_position.y, player_node.global_position.z)
	if global_position.distance_to(look_pos) > 0.2:
		look_at(look_pos, Vector3.UP)

	var anim_state: String = "idle"
	if cast_anim_timer > 0.0:
		anim_state = "cast"
	elif move_spd > 0.35:
		anim_state = "run"

	if rig != null:
		rig.call("update_pose", anim_state, delta, cast_anim_timer, 0, clampf(cast_anim_timer * 2.0, 0.0, 1.0))

	if hit_flinch_timer > 0.0:
		visual.position.z = sin(hit_flinch_timer * 32.0) * 0.14
	else:
		visual.position.z = move_toward(visual.position.z, 0.0, 4.0 * delta)

	cast_cd -= delta
	if cast_cd <= 0.0:
		_cast_next_spell()

func _cast_next_spell() -> void:
	var kit_id: String = GameState.boss_id
	var spell: Dictionary = SpellRegistry.pick_spell(kit_id, GameState.boss_hp, GameState.boss_phase)
	if spell.is_empty():
		cast_cd = 1.6
		return

	cast_anim_timer = 0.65
	if grimoire != null:
		grimoire.call("pulse_cast", 1.1)
	var kit: Dictionary = SpellRegistry.kits[kit_id]
	GameState.emit_shout(str(kit["name"]), str(kit["attribute"]), str(spell["name"]), str(kit["color"]), false)

	var base_dir: Vector3 = (player_node.global_position - global_position).normalized()
	base_dir.y = 0.0
	var bolts_list: Array = spell.get("bolts", [])
	for i: int in range(bolts_list.size()):
		var raw_entry: Variant = bolts_list[i]
		if not (raw_entry is Array):
			continue
		var entry: Array = raw_entry
		var kind: String = str(entry[0])
		var raw_ang: Variant = entry[1]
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
	if defeated or GameState.boss_hp <= 0.0:
		return
	hit_flinch_timer = 0.24
	GameState.boss_hp = maxf(0.0, GameState.boss_hp - amount)
	_check_phase_triggers()
	GameState.hud_updated.emit()

func _trigger_defeat() -> void:
	defeated = true
	defeat_timer = 0.0
	defeat_signal_sent = false
	if grimoire != null:
		grimoire.visible = false
	GameState.set("boss_is_defeated", true)
	for b: Node in get_tree().get_nodes_in_group("magic_bolts"):
		b.queue_free()
	_spawn_defeat_burst()
	GameState.screen_flash.emit(Color(1.0, 0.9, 0.55, 1.0), 0.35)

func _spawn_defeat_burst() -> void:
	var burst: CPUParticles3D = CPUParticles3D.new()
	var sm: SphereMesh = SphereMesh.new()
	sm.radius = 0.14
	sm.height = 0.28
	sm.radial_segments = 6
	sm.rings = 4
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.albedo_color = Color(0.95, 0.82, 0.42, 0.95)
	mat.emission_enabled = true
	mat.emission = Color(1.0, 0.65, 0.32, 1.0)
	mat.emission_energy_multiplier = 2.8
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	sm.material = mat
	burst.mesh = sm
	burst.amount = 34
	burst.lifetime = 1.05
	burst.one_shot = true
	burst.explosiveness = 0.9
	burst.direction = Vector3(0.0, 1.0, 0.0)
	burst.spread = 180.0
	burst.initial_velocity_min = 3.0
	burst.initial_velocity_max = 8.5
	burst.gravity = Vector3(0.0, -5.0, 0.0)
	get_parent().add_child(burst)
	burst.global_position = global_position + Vector3(0.0, 1.1, 0.0)
	burst.emitting = true
	var t: SceneTreeTimer = get_tree().create_timer(1.6)
	t.timeout.connect(burst.queue_free)

func _check_phase_triggers() -> void:
	if GameState.boss_id == "heath":
		if not noelle_dome_triggered and GameState.boss_hp <= 68.0:
			noelle_dome_triggered = true
			GameState.boss_phase = 2
			GameState.boss_title = "Ice Magic - Blizzard"
			if arena_node != null and arena_node.has_method("show_sea_dragon_nest"):
				arena_node.call("show_sea_dragon_nest", true)
			if arena_node != null and arena_node.has_method("trigger_ally_cast"):
				arena_node.call("trigger_ally_cast", "noelle")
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
			_trigger_defeat()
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
			_trigger_defeat()
	elif GameState.boss_id == "revchi" and GameState.boss_hp <= 0.0:
		GameState.banner_shown.emit("REVCHI DEFEATED!")
		GameState.dialogue_requested.emit("Yuno", "You really came for me, Asta... Then remember: I'm going to become the Wizard King!")
		_trigger_defeat()
	elif GameState.boss_hp <= 0.0:
		GameState.banner_shown.emit("%s DEFEATED!" % GameState.boss_name)
		_trigger_defeat()
