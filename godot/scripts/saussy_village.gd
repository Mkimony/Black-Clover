extends Node3D

## Complete plug-and-play arena loader for Clover Chronicle 3D (Godot 4.8).
## Auto-loads full arenas from res://assets/models/arenas/<id>.glb if present,
## otherwise assembles each arena directly from the real bundled standalone building .glb files
## in res://assets/models/buildings/ so every scene looks great out of the box!

var mist_group: Node3D
var ice_spires: Node3D
var sea_dragon_dome: Node3D
var snow_particles: CPUParticles3D
var world_env: WorldEnvironment

var arena_presets: Dictionary = {
	"saussy_village": {
		"radius": 24.0,
		"fog_enabled": true,
		"fog_color": Color(0.761, 0.851, 0.918, 1.0),
		"fog_density": 0.022,
		"ambient_color": Color(0.714, 0.816, 0.91, 1.0),
		"ambient_energy": 0.78,
	},
	"colosseum": {
		"radius": 22.0,
		"fog_enabled": true,
		"fog_color": Color(0.91, 0.867, 0.776, 1.0),
		"fog_density": 0.004,
		"ambient_color": Color(1.0, 0.949, 0.863, 1.0),
		"ambient_energy": 0.88,
	},
	"hage_village": {
		"radius": 26.0,
		"fog_enabled": true,
		"fog_color": Color(0.788, 0.886, 0.961, 1.0),
		"fog_density": 0.005,
		"ambient_color": Color(0.91, 0.949, 0.863, 1.0),
		"ambient_energy": 0.9,
	},
	"royal_capital": {
		"radius": 34.0,
		"fog_enabled": true,
		"fog_color": Color(0.839, 0.91, 0.973, 1.0),
		"fog_density": 0.003,
		"ambient_color": Color(1.0, 0.961, 0.902, 1.0),
		"ambient_energy": 0.92,
	},
	"bulls_exterior": {
		"radius": 22.0,
		"fog_enabled": true,
		"fog_color": Color(0.706, 0.788, 0.722, 1.0),
		"fog_density": 0.008,
		"ambient_color": Color(0.847, 0.902, 0.835, 1.0),
		"ambient_energy": 0.8,
	},
	"dungeon": {
		"radius": 16.0,
		"fog_enabled": true,
		"fog_color": Color(0.106, 0.09, 0.149, 1.0),
		"fog_density": 0.018,
		"ambient_color": Color(0.545, 0.486, 0.761, 1.0),
		"ambient_energy": 0.78,
	},
}

func setup_scene(scene_id: String, env_node: WorldEnvironment) -> float:
	world_env = env_node
	for child: Node in get_children():
		child.queue_free()

	var preset: Dictionary = arena_presets.get(scene_id, arena_presets["saussy_village"]) as Dictionary
	var arena_radius: float = float(preset["radius"])

	var full_arena_path: String = "res://assets/models/arenas/%s.glb" % scene_id
	if ResourceLoader.exists(full_arena_path):
		var packed: PackedScene = load(full_arena_path) as PackedScene
		if packed != null:
			add_child(packed.instantiate())
	else:
		match scene_id:
			"saussy_village":
				_assemble_saussy_from_buildings()
			"hage_village":
				_assemble_hage_from_buildings()
			"royal_capital":
				_assemble_capital_from_buildings()
			"dungeon":
				_assemble_dungeon_from_buildings()
			"colosseum":
				_assemble_colosseum()
			_:
				_assemble_courtyard(Color(0.329, 0.431, 0.282, 1.0), Color(0.62, 0.545, 0.439, 1.0))

	_build_ground_collider(arena_radius + 14.0)
	_apply_atmosphere(preset)
	_build_dynamic_saussy_vfx(scene_id == "saussy_village")
	if scene_id == "saussy_village":
		set_mist_cleared(GameState.saussy_mist_cleared)
	return arena_radius

func _place_building(id: String, pos: Vector3, yaw: float = 0.0, scl: float = 1.0) -> void:
	var path: String = "res://assets/models/buildings/%s.glb" % id
	if not ResourceLoader.exists(path):
		return
	var packed: PackedScene = load(path) as PackedScene
	if packed == null:
		return
	var inst: Node3D = packed.instantiate() as Node3D
	if inst == null:
		return
	inst.position = pos
	inst.rotation.y = yaw
	inst.scale = Vector3.ONE * scl
	add_child(inst)

func _add_disc_floor(radius: float, color: Color, y_pos: float = -0.1, roughness: float = 0.9) -> void:
	var m: MeshInstance3D = MeshInstance3D.new()
	var c: CylinderMesh = CylinderMesh.new()
	c.top_radius = radius
	c.bottom_radius = radius + 0.4
	c.height = 0.2
	c.radial_segments = 48
	m.mesh = c
	m.position.y = y_pos
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = roughness
	m.material_override = mat
	add_child(m)

func _assemble_saussy_from_buildings() -> void:
	_add_disc_floor(46.0, Color(0.863, 0.91, 0.957, 1.0), -0.12, 0.92)
	_add_disc_floor(13.2, Color(0.533, 0.58, 0.651, 1.0), -0.02, 0.86)
	_place_building("saussy_elder_lodge", Vector3(0.0, 0.0, -23.5), 0.0)
	_place_building("saussy_cottage", Vector3(-19.8, 0.0, -11.8), 0.56)
	_place_building("saussy_cottage", Vector3(19.8, 0.0, -11.8), -0.56)
	_place_building("saussy_cottage", Vector3(-21.4, 0.0, 5.6), 1.38)
	_place_building("saussy_cottage", Vector3(21.4, 0.0, 5.6), -1.38)
	_place_building("saussy_cottage", Vector3(-16.2, 0.0, 16.4), 2.48)
	_place_building("saussy_cottage", Vector3(16.2, 0.0, 16.4), -2.48)
	_place_building("saussy_well", Vector3(-9.4, 0.0, -2.5), 0.0)
	_place_building("saussy_roasting_pit", Vector3(8.6, 0.0, -5.2), -0.58)
	var trunk_mat: StandardMaterial3D = StandardMaterial3D.new()
	trunk_mat.albedo_color = Color(0.302, 0.212, 0.149, 1.0)
	var pine_mat: StandardMaterial3D = StandardMaterial3D.new()
	pine_mat.albedo_color = Color(0.157, 0.286, 0.251, 1.0)
	for i: int in range(28):
		var a: float = float(i) * TAU / 28.0
		var r: float = 31.0 + float(i % 3) * 4.5
		var pine: Node3D = Node3D.new()
		pine.position = Vector3(cos(a) * r, 0.0, sin(a) * r)
		var trunk: MeshInstance3D = MeshInstance3D.new()
		var tm: CylinderMesh = CylinderMesh.new()
		tm.top_radius = 0.25
		tm.bottom_radius = 0.42
		tm.height = 3.0
		trunk.mesh = tm
		trunk.position.y = 1.5
		trunk.material_override = trunk_mat
		pine.add_child(trunk)
		var crown: MeshInstance3D = MeshInstance3D.new()
		var cm: CylinderMesh = CylinderMesh.new()
		cm.top_radius = 0.06
		cm.bottom_radius = 2.3
		cm.height = 6.5
		crown.mesh = cm
		crown.position.y = 5.6
		crown.material_override = pine_mat
		pine.add_child(crown)
		add_child(pine)

func _assemble_hage_from_buildings() -> void:
	_add_disc_floor(52.0, Color(0.373, 0.549, 0.275, 1.0), -0.12, 0.94)
	_add_disc_floor(12.0, Color(0.776, 0.663, 0.471, 1.0), -0.02, 0.92)
	_place_building("grimoire_tower", Vector3(0.0, 0.0, -24.0), 0.0)
	_place_building("hage_church", Vector3(-18.0, 0.0, -14.0), 0.42)
	_place_building("hage_windmill", Vector3(20.5, 0.0, -14.5), -0.5)
	_place_building("demon_skull", Vector3(-24.0, 0.0, -32.0), 0.35)
	_place_building("hage_well", Vector3(-6.4, 0.0, -4.4), 0.0)

func _assemble_capital_from_buildings() -> void:
	_add_disc_floor(68.0, Color(0.812, 0.761, 0.667, 1.0), -0.12, 0.88)
	_place_building("capital_gate", Vector3(0.0, 0.0, -24.0), 0.0)
	_place_building("capital_fountain", Vector3(7.8, 0.0, -14.0), 0.0)
	_place_building("capital_clocktower", Vector3(-28.0, 0.0, -10.5), 0.0)
	_place_building("capital_cathedral", Vector3(-24.0, 0.0, -38.0), 0.0)
	_place_building("capital_rotunda", Vector3(26.0, 0.0, -22.0), 0.0)
	_place_building("capital_windmill", Vector3(-42.0, 0.0, 8.0), 0.2)
	_place_building("capital_barracks", Vector3(34.0, 0.0, 6.0), -0.3)

func _assemble_dungeon_from_buildings() -> void:
	_add_disc_floor(26.0, Color(0.165, 0.149, 0.204, 1.0), -0.12, 0.88)
	_place_building("dungeon_vault", Vector3(0.0, 0.0, -14.2), 0.0)

func _assemble_colosseum() -> void:
	_add_disc_floor(26.0, Color(0.812, 0.753, 0.624, 1.0), -0.1, 0.85)
	var border: MeshInstance3D = MeshInstance3D.new()
	var bt: TorusMesh = TorusMesh.new()
	bt.inner_radius = 19.6
	bt.outer_radius = 22.4
	border.mesh = bt
	border.position.y = 0.05
	var bmat: StandardMaterial3D = StandardMaterial3D.new()
	bmat.albedo_color = Color(0.18, 0.31, 0.275, 1.0)
	bmat.roughness = 0.6
	border.material_override = bmat
	add_child(border)
	var ring: MeshInstance3D = MeshInstance3D.new()
	var t: TorusMesh = TorusMesh.new()
	t.inner_radius = 9.4
	t.outer_radius = 9.8
	ring.mesh = t
	ring.position.y = 0.08
	var gold: StandardMaterial3D = StandardMaterial3D.new()
	gold.albedo_color = Color(0.847, 0.69, 0.345, 1.0)
	gold.metallic = 0.85
	gold.roughness = 0.28
	ring.material_override = gold
	add_child(ring)

func _assemble_courtyard(outer_col: Color, inner_col: Color) -> void:
	_add_disc_floor(36.0, outer_col, -0.12, 0.92)
	_add_disc_floor(12.5, inner_col, -0.02, 0.88)

func _apply_atmosphere(preset: Dictionary) -> void:
	if world_env == null or world_env.environment == null:
		return
	var env: Environment = world_env.environment
	env.fog_enabled = bool(preset["fog_enabled"])
	env.fog_light_color = preset["fog_color"] as Color
	env.fog_density = float(preset["fog_density"])
	env.ambient_light_color = preset["ambient_color"] as Color
	env.ambient_light_energy = float(preset["ambient_energy"])

func _build_ground_collider(radius: float) -> void:
	var body: StaticBody3D = StaticBody3D.new()
	var shape: CollisionShape3D = CollisionShape3D.new()
	var cyl: CylinderShape3D = CylinderShape3D.new()
	cyl.radius = radius
	cyl.height = 0.6
	shape.shape = cyl
	shape.position.y = -0.3
	body.add_child(shape)
	add_child(body)

func _build_dynamic_saussy_vfx(is_saussy: bool) -> void:
	mist_group = Node3D.new()
	ice_spires = Node3D.new()
	sea_dragon_dome = Node3D.new()
	sea_dragon_dome.visible = false
	add_child(mist_group)
	add_child(ice_spires)
	add_child(sea_dragon_dome)

	if not is_saussy:
		return

	var spires_path: String = "res://assets/models/props/heath_ice_spires.glb"
	if ResourceLoader.exists(spires_path):
		var sp_packed: PackedScene = load(spires_path) as PackedScene
		if sp_packed != null:
			ice_spires.add_child(sp_packed.instantiate())

	var dome_path: String = "res://assets/models/props/sea_dragon_dome.glb"
	if ResourceLoader.exists(dome_path):
		var dome_packed: PackedScene = load(dome_path) as PackedScene
		if dome_packed != null:
			sea_dragon_dome.add_child(dome_packed.instantiate())

	snow_particles = CPUParticles3D.new()
	var flake_mesh: SphereMesh = SphereMesh.new()
	flake_mesh.radius = 0.07
	flake_mesh.height = 0.14
	flake_mesh.radial_segments = 6
	flake_mesh.rings = 4
	var flake_mat: StandardMaterial3D = StandardMaterial3D.new()
	flake_mat.albedo_color = Color(0.94, 0.98, 1.0, 0.9)
	flake_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	flake_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	flake_mesh.material = flake_mat
	snow_particles.mesh = flake_mesh
	snow_particles.amount = 180
	snow_particles.lifetime = 5.0
	snow_particles.position = Vector3(0.0, 14.0, 0.0)
	snow_particles.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	snow_particles.emission_box_extents = Vector3(24.0, 1.0, 24.0)
	snow_particles.gravity = Vector3(0.0, -2.4, 0.0)
	snow_particles.scale_amount_min = 0.7
	snow_particles.scale_amount_max = 1.3
	add_child(snow_particles)

func set_mist_cleared(cleared: bool) -> void:
	if mist_group != null:
		mist_group.visible = not cleared
	if ice_spires != null:
		ice_spires.visible = not cleared
	if world_env != null and world_env.environment != null:
		var env: Environment = world_env.environment
		env.fog_enabled = true
		env.fog_light_color = Color(0.824, 0.91, 0.965, 1.0) if cleared else Color(0.761, 0.851, 0.918, 1.0)
		env.fog_density = 0.008 if cleared else 0.022
		env.ambient_light_color = Color(0.91, 0.957, 1.0, 1.0) if cleared else Color(0.714, 0.816, 0.91, 1.0)
		env.ambient_light_energy = 0.92 if cleared else 0.78

func show_sea_dragon_nest(is_visible_dome: bool) -> void:
	if sea_dragon_dome != null:
		sea_dragon_dome.visible = is_visible_dome
