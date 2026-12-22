extends CharacterBody3D
class_name AstaController

## Player-controlled Asta with procedural limb/sword animation (RigAnimator),
## 3-hit anime slash combo, Block & Perfect Parry, Dodge i-frames,
## Anti-Magic Slash Wave, Bull Thrust Dash-Strike, and hit-spark VFX.

const MagicBoltScene = preload("res://scripts/magic_bolt.gd")
const RigAnimatorScript = preload("res://scripts/rig_animator.gd")
const GrimoireScript = preload("res://scripts/grimoire_companion.gd")

const SPEED: float = 6.8
const SPRINT_SPEED: float = 10.2
const DODGE_SPEED: float = 15.0
const GRAVITY: float = 22.0

@export var boss_node: Node3D
@export var arena_radius: float = 12.2

var visual: Node3D
var model_root: Node3D
var slash_arc: MeshInstance3D
var guard_ring: MeshInstance3D
var rig: RefCounted = null
var grimoire: Node3D = null

var state: String = "idle"
var state_timer: float = 0.0
var combo_step: int = 0
var block_held_time: float = 0.0
var dash_cd: float = 0.0
var wave_cd: float = 0.0
var dodge_dir: Vector3 = Vector3.FORWARD
var hit_dealt: bool = false
var anim_state: String = "idle"

func _ready() -> void:
	var col: CollisionShape3D = CollisionShape3D.new()
	var cap: CapsuleShape3D = CapsuleShape3D.new()
	cap.radius = 0.48
	cap.height = 1.8
	col.shape = cap
	col.position.y = 0.9
	add_child(col)

	visual = Node3D.new()
	add_child(visual)
	_build_visual()

func _build_visual() -> void:
	model_root = Node3D.new()
	visual.add_child(model_root)

	var glb_path: String = "res://assets/models/characters/asta.glb"
	if ResourceLoader.exists(glb_path):
		var res: Resource = ResourceLoader.load(glb_path)
		if res is PackedScene:
			var packed: PackedScene = res
			var inst: Node = packed.instantiate()
			if inst is Node3D:
				var hero: Node3D = inst
				hero.rotation.y = PI
				model_root.add_child(hero)
				rig = RigAnimatorScript.new()
				rig.call("bind_model", hero)
	else:
		var body: MeshInstance3D = MeshInstance3D.new()
		var bm: BoxMesh = BoxMesh.new()
		bm.size = Vector3(0.75, 0.9, 0.45)
		body.mesh = bm
		body.position.y = 1.05
		var bmat: StandardMaterial3D = StandardMaterial3D.new()
		bmat.albedo_color = Color(0.118, 0.137, 0.173, 1.0)
		body.material_override = bmat
		model_root.add_child(body)

	slash_arc = MeshInstance3D.new()
	var t: TorusMesh = TorusMesh.new()
	t.inner_radius = 1.15
	t.outer_radius = 1.65
	slash_arc.mesh = t
	slash_arc.position = Vector3(0.0, 1.15, -0.82)
	slash_arc.scale = Vector3(1.22, 0.24, 0.78)
	var s_mat: StandardMaterial3D = StandardMaterial3D.new()
	s_mat.albedo_color = Color(1.0, 0.2, 0.34, 0.9)
	s_mat.emission_enabled = true
	s_mat.emission = Color(1.0, 0.157, 0.298, 1.0)
	s_mat.emission_energy_multiplier = 3.0
	s_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	s_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	slash_arc.material_override = s_mat
	slash_arc.visible = false
	visual.add_child(slash_arc)

	guard_ring = MeshInstance3D.new()
	var gt: TorusMesh = TorusMesh.new()
	gt.inner_radius = 0.82
	gt.outer_radius = 0.96
	guard_ring.mesh = gt
	guard_ring.position = Vector3(0.0, 1.18, -0.72)
	guard_ring.rotation_degrees.x = 90.0
	var g_mat: StandardMaterial3D = StandardMaterial3D.new()
	g_mat.albedo_color = Color(1.0, 0.35, 0.45, 0.78)
	g_mat.emission_enabled = true
	g_mat.emission = Color(1.0, 0.208, 0.337, 1.0)
	g_mat.emission_energy_multiplier = 2.0
	g_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	g_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	guard_ring.material_override = g_mat
	guard_ring.visible = false
	visual.add_child(guard_ring)

	grimoire = GrimoireScript.new()
	grimoire.call("setup", "asta", -1.0)
	visual.add_child(grimoire)

func _physics_process(delta: float) -> void:
	state_timer += delta
	dash_cd = maxf(0.0, dash_cd - delta)
	wave_cd = maxf(0.0, wave_cd - delta)
	GameState.set("dash_cd", dash_cd)
	GameState.set("wave_cd", wave_cd)

	var st_t: float = float(GameState.get("streak_timer"))
	if st_t > 0.0:
		st_t = maxf(0.0, st_t - delta)
		GameState.set("streak_timer", st_t)
		if st_t <= 0.0:
			GameState.set("hit_streak", 0)
			GameState.hud_updated.emit()

	if GameState.surge_timer > 0.0:
		GameState.surge_timer = maxf(0.0, GameState.surge_timer - delta)
		if GameState.surge_timer <= 0.0:
			GameState.anti_magic = 0.0
	if grimoire != null:
		grimoire.call("set_surge", GameState.surge_timer > 0.0)

	if not is_on_floor():
		velocity.y -= GRAVITY * delta

	var input_vec: Vector2 = Vector2(
		Input.get_action_strength("move_right") - Input.get_action_strength("move_left"),
		Input.get_action_strength("move_back") - Input.get_action_strength("move_forward")
	)
	var move_dir: Vector3 = Vector3(input_vec.x, 0.0, input_vec.y).normalized()

	var boss_down: bool = bool(GameState.get("boss_is_defeated"))
	if not boss_down:
		if Input.is_action_just_pressed("switch_sword"):
			GameState.switch_sword()
		if Input.is_action_just_pressed("attack") and state in ["idle", "run", "block"]:
			_start_slash()
		elif Input.is_action_just_pressed("dodge") and state in ["idle", "run", "block"]:
			_start_dodge(move_dir)
		elif Input.is_action_just_pressed("wave_slash") and wave_cd <= 0.0:
			_fire_antimagic_wave()
		elif Input.is_action_just_pressed("bull_thrust") and dash_cd <= 0.0:
			_start_bull_thrust()

	var want_block: bool = (not boss_down) and Input.is_action_pressed("block") and GameState.guard_stamina > 5.0
	if want_block and state in ["idle", "run", "block"]:
		if state != "block":
			block_held_time = 0.0
		state = "block"
		block_held_time += delta
		GameState.guard_stamina = maxf(0.0, GameState.guard_stamina - 6.0 * delta)
		_reflect_nearby_bolts(true, block_held_time <= 0.34)
	else:
		if state == "block":
			state = "idle"
		GameState.guard_stamina = minf(100.0, GameState.guard_stamina + 28.0 * delta)

	GameState.set("is_blocking", state == "block")
	guard_ring.visible = (state == "block")
	if guard_ring.visible:
		guard_ring.rotate_z(3.2 * delta)

	anim_state = state
	match state:
		"dodge":
			velocity.x = dodge_dir.x * DODGE_SPEED
			velocity.z = dodge_dir.z * DODGE_SPEED
			slash_arc.visible = false
			if state_timer >= 0.3:
				state = "idle"
		"dash":
			velocity.x = dodge_dir.x * 20.0
			velocity.z = dodge_dir.z * 20.0
			slash_arc.visible = true
			slash_arc.rotation.z = state_timer * 12.0
			if not hit_dealt and boss_node != null and global_position.distance_to(boss_node.global_position) < 2.8:
				hit_dealt = true
				boss_node.call("take_damage", 12.0)
				_spawn_hit_sparks(boss_node.global_position + Vector3(0.0, 1.2, 0.0))
				GameState.banner_shown.emit("BULL THRUST!")
			if state_timer >= 0.28:
				state = "idle"
		"slash":
			velocity.x = move_toward(velocity.x, 0.0, 22.0 * delta)
			velocity.z = move_toward(velocity.z, 0.0, 22.0 * delta)
			slash_arc.visible = state_timer < 0.26
			slash_arc.rotation.z = (-0.65 + float(combo_step) * 0.72) + state_timer * 9.0
			_reflect_nearby_bolts(false, false)
			if not hit_dealt and state_timer >= 0.09 and boss_node != null:
				hit_dealt = true
				if global_position.distance_to(boss_node.global_position) < 3.6:
					var dmg_table: Array[float] = [6.5, 7.5, 11.5]
					var mult: float = 1.35 if GameState.surge_timer > 0.0 else 1.0
					var dmg: float = dmg_table[combo_step] * mult
					boss_node.call("take_damage", dmg)
					_spawn_hit_sparks(boss_node.global_position + Vector3(0.0, 1.2, 0.0))
					GameState.add_hit_streak(8)
			if state_timer >= 0.34:
				state = "idle"
				slash_arc.visible = false
		"block":
			velocity.x = move_toward(velocity.x, 0.0, 18.0 * delta)
			velocity.z = move_toward(velocity.z, 0.0, 18.0 * delta)
			slash_arc.visible = false
			anim_state = "block"
		_:
			slash_arc.visible = false
			var sprinting: bool = Input.is_action_pressed("sprint") and move_dir.length() > 0.1 and GameState.sprint_stamina > 4.0
			if sprinting:
				GameState.sprint_stamina = maxf(0.0, GameState.sprint_stamina - 22.0 * delta)
			else:
				GameState.sprint_stamina = minf(100.0, GameState.sprint_stamina + 18.0 * delta)
			var spd: float = SPRINT_SPEED if sprinting else SPEED
			velocity.x = move_dir.x * spd
			velocity.z = move_dir.z * spd
			if move_dir.length() > 0.05:
				state = "run"
				anim_state = "sprint" if sprinting else "run"
				var target_yaw: float = atan2(-move_dir.x, -move_dir.z)
				visual.rotation.y = lerp_angle(visual.rotation.y, target_yaw, 12.0 * delta)
			else:
				state = "idle"
				anim_state = "idle"

	if rig != null:
		rig.call("update_pose", anim_state, delta, state_timer, combo_step, 0.0)

	move_and_slide()
	var flat: Vector2 = Vector2(global_position.x, global_position.z)
	if flat.length() > arena_radius:
		flat = flat.normalized() * arena_radius
		global_position.x = flat.x
		global_position.z = flat.y

func _start_slash() -> void:
	state = "slash"
	state_timer = 0.0
	hit_dealt = false
	combo_step = (combo_step + 1) % 3
	if boss_node != null and not bool(GameState.get("boss_is_defeated")):
		var to_b: Vector3 = boss_node.global_position - global_position
		if to_b.length() < 5.5:
			visual.rotation.y = atan2(-to_b.x, -to_b.z)

func _start_dodge(move_dir: Vector3) -> void:
	state = "dodge"
	state_timer = 0.0
	dodge_dir = move_dir if move_dir.length() > 0.1 else -visual.global_transform.basis.z.normalized()

func _start_bull_thrust() -> void:
	state = "dash"
	state_timer = 0.0
	dash_cd = 2.6
	hit_dealt = false
	if boss_node != null:
		dodge_dir = (boss_node.global_position - global_position).normalized()
		dodge_dir.y = 0.0
		visual.rotation.y = atan2(-dodge_dir.x, -dodge_dir.z)
	else:
		dodge_dir = -visual.global_transform.basis.z.normalized()

func _fire_antimagic_wave() -> void:
	wave_cd = 3.2
	state = "slash"
	state_timer = 0.0
	hit_dealt = true
	combo_step = 2
	var bolt: Area3D = MagicBoltScene.new()
	bolt.set("kind", "antimagic")
	bolt.set("speed", 16.0)
	bolt.set("damage", 11.0)
	bolt.set("reflected", true)
	bolt.set("caster_node", boss_node)
	bolt.set("target_node", boss_node)
	var dir: Vector3 = -visual.global_transform.basis.z.normalized()
	if boss_node != null:
		dir = (boss_node.global_position - global_position).normalized()
	dir.y = 0.0
	bolt.set("direction", dir)
	var spawn_pos: Vector3 = global_position + Vector3(0.0, 1.25, 0.0) + dir * 1.1
	get_parent().add_child(bolt)
	bolt.global_position = spawn_pos
	if grimoire != null:
		grimoire.call("pulse_cast", 1.35)
	GameState.emit_shout("Asta", "Anti-Magic", "Black Slash Wave!", "#ff3556", true)

func _spawn_hit_sparks(pos: Vector3) -> void:
	var burst: CPUParticles3D = CPUParticles3D.new()
	var sm: SphereMesh = SphereMesh.new()
	sm.radius = 0.08
	sm.height = 0.16
	sm.radial_segments = 6
	sm.rings = 4
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.albedo_color = Color(1.0, 0.22, 0.36, 1.0)
	mat.emission_enabled = true
	mat.emission = Color(1.0, 0.24, 0.38, 1.0)
	mat.emission_energy_multiplier = 3.0
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	sm.material = mat
	burst.mesh = sm
	burst.amount = 14
	burst.lifetime = 0.38
	burst.one_shot = true
	burst.explosiveness = 0.95
	burst.direction = Vector3(0.0, 1.0, 0.0)
	burst.spread = 180.0
	burst.initial_velocity_min = 3.0
	burst.initial_velocity_max = 7.5
	burst.gravity = Vector3(0.0, -9.0, 0.0)
	get_parent().add_child(burst)
	burst.global_position = pos
	burst.emitting = true
	var timer: SceneTreeTimer = get_tree().create_timer(0.9)
	timer.timeout.connect(burst.queue_free)

func _reflect_nearby_bolts(from_parry: bool, perfect: bool) -> void:
	var max_dist: float = 2.2 if from_parry else 2.5
	for node: Node in get_tree().get_nodes_in_group("magic_bolts"):
		if node is Area3D and not bool(node.get("reflected")):
			var b: Area3D = node as Area3D
			if b.global_position.distance_to(global_position + Vector3(0.0, 1.1, 0.0)) < max_dist:
				b.call("reflect", from_parry, perfect)
				if perfect:
					GameState.screen_flash.emit(Color(1.0, 0.85, 0.36, 1.0), 0.26)

func take_damage(amount: float) -> void:
	if state == "dodge":
		GameState.add_hit_streak(12)
		GameState.banner_shown.emit("CLOSE DODGE!")
		return
	if state == "block":
		GameState.add_hit_streak(6)
		return
	GameState.asta_hp = maxf(0.0, GameState.asta_hp - amount)
	GameState.screen_flash.emit(Color(0.95, 0.12, 0.22, 1.0), 0.32)
	GameState.hud_updated.emit()
	if GameState.asta_hp <= 0.0:
		GameState.banner_shown.emit("PUSH PAST YOUR LIMITS!")
		GameState.asta_hp = GameState.asta_max_hp
