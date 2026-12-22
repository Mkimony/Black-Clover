extends CharacterBody3D
class_name AstaController

## Player-controlled Asta with 3-hit slash combo, Block & Perfect Parry, Dodge i-frames,
## Anti-Magic Slash Wave, Bull Thrust Dash-Strike, and automatic loading of asta.glb.

const MagicBoltScene = preload("res://scripts/magic_bolt.gd")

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
var state: String = "idle"
var state_timer: float = 0.0
var combo_step: int = 0
var block_held_time: float = 0.0
var dash_cd: float = 0.0
var wave_cd: float = 0.0
var dodge_dir: Vector3 = Vector3.FORWARD
var hit_dealt: bool = false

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
		var packed: PackedScene = load(glb_path) as PackedScene
		if packed != null:
			var inst: Node3D = packed.instantiate() as Node3D
			if inst != null:
				inst.rotation.y = PI
				model_root.add_child(inst)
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
	t.inner_radius = 1.1
	t.outer_radius = 1.55
	slash_arc.mesh = t
	slash_arc.position = Vector3(0.0, 1.15, -0.75)
	slash_arc.scale = Vector3(1.15, 0.25, 0.72)
	var s_mat: StandardMaterial3D = StandardMaterial3D.new()
	s_mat.albedo_color = Color(1.0, 0.2, 0.34, 0.88)
	s_mat.emission_enabled = true
	s_mat.emission = Color(1.0, 0.157, 0.298, 1.0)
	s_mat.emission_energy_multiplier = 2.6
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

func _physics_process(delta: float) -> void:
	state_timer += delta
	dash_cd = maxf(0.0, dash_cd - delta)
	wave_cd = maxf(0.0, wave_cd - delta)

	if GameState.surge_timer > 0.0:
		GameState.surge_timer = maxf(0.0, GameState.surge_timer - delta)
		if GameState.surge_timer <= 0.0:
			GameState.anti_magic = 0.0

	if not is_on_floor():
		velocity.y -= GRAVITY * delta

	var input_vec: Vector2 = Vector2(
		Input.get_action_strength("move_right") - Input.get_action_strength("move_left"),
		Input.get_action_strength("move_back") - Input.get_action_strength("move_forward")
	)
	var move_dir: Vector3 = Vector3(input_vec.x, 0.0, input_vec.y).normalized()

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

	var want_block: bool = Input.is_action_pressed("block") and GameState.guard_stamina > 5.0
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

	guard_ring.visible = (state == "block")
	if guard_ring.visible:
		guard_ring.rotate_z(3.2 * delta)

	match state:
		"dodge":
			velocity.x = dodge_dir.x * DODGE_SPEED
			velocity.z = dodge_dir.z * DODGE_SPEED
			model_root.rotation.x = lerp(model_root.rotation.x, -0.32, 14.0 * delta)
			slash_arc.visible = false
			if state_timer >= 0.3:
				state = "idle"
		"dash":
			velocity.x = dodge_dir.x * 20.0
			velocity.z = dodge_dir.z * 20.0
			model_root.rotation.x = lerp(model_root.rotation.x, -0.45, 16.0 * delta)
			slash_arc.visible = true
			if not hit_dealt and boss_node != null and global_position.distance_to(boss_node.global_position) < 2.8:
				hit_dealt = true
				boss_node.call("take_damage", 12.0)
				GameState.banner_shown.emit("BULL THRUST!")
			if state_timer >= 0.28:
				state = "idle"
		"slash":
			velocity.x = move_toward(velocity.x, 0.0, 22.0 * delta)
			velocity.z = move_toward(velocity.z, 0.0, 22.0 * delta)
			slash_arc.visible = state_timer < 0.24
			slash_arc.rotation.z = (-0.5 + float(combo_step) * 0.65) + state_timer * 7.0
			model_root.rotation.y = sin(state_timer * 18.0) * 0.45
			model_root.rotation.x = lerp(model_root.rotation.x, -0.18, 14.0 * delta)
			_reflect_nearby_bolts(false, false)
			if not hit_dealt and state_timer >= 0.1 and boss_node != null:
				hit_dealt = true
				if global_position.distance_to(boss_node.global_position) < 3.5:
					var dmg_table: Array[float] = [6.0, 7.0, 11.0]
					var mult: float = 1.3 if GameState.surge_timer > 0.0 else 1.0
					var dmg: float = dmg_table[combo_step] * mult
					boss_node.call("take_damage", dmg)
					GameState.add_hit_streak(8)
			if state_timer >= 0.34:
				state = "idle"
				slash_arc.visible = false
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
			if move_dir.length() > 0.05 and state != "block":
				state = "run"
				var target_yaw: float = atan2(-move_dir.x, -move_dir.z)
				visual.rotation.y = lerp_angle(visual.rotation.y, target_yaw, 12.0 * delta)
				model_root.position.y = absf(sin(float(Time.get_ticks_msec()) * 0.014)) * (0.14 if sprinting else 0.08)
				model_root.rotation.x = lerp(model_root.rotation.x, -0.22 if sprinting else -0.1, 12.0 * delta)
			elif state != "block":
				state = "idle"
				model_root.position.y = sin(float(Time.get_ticks_msec()) * 0.004) * 0.03
				model_root.rotation.x = lerp(model_root.rotation.x, 0.0, 10.0 * delta)
			model_root.rotation.y = lerp(model_root.rotation.y, 0.0, 12.0 * delta)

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
	GameState.emit_shout("Asta", "Anti-Magic", "Black Slash Wave!", "#ff3556", true)

func _reflect_nearby_bolts(from_parry: bool, perfect: bool) -> void:
	var max_dist: float = 2.2 if from_parry else 2.5
	for node: Node in get_tree().get_nodes_in_group("magic_bolts"):
		if node is Area3D and not bool(node.get("reflected")):
			var b: Area3D = node as Area3D
			if b.global_position.distance_to(global_position + Vector3(0.0, 1.1, 0.0)) < max_dist:
				b.call("reflect", from_parry, perfect)

func take_damage(amount: float) -> void:
	if state == "dodge":
		GameState.add_hit_streak(12)
		GameState.banner_shown.emit("CLOSE DODGE!")
		return
	if state == "block":
		GameState.add_hit_streak(6)
		return
	GameState.asta_hp = maxf(0.0, GameState.asta_hp - amount)
	GameState.hud_updated.emit()
	if GameState.asta_hp <= 0.0:
		GameState.banner_shown.emit("PUSH PAST YOUR LIMITS!")
		GameState.asta_hp = GameState.asta_max_hp
