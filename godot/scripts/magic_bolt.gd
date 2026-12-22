extends Area3D
class_name MagicBolt

## Multi-part elemental spell projectile with spinning VFX, flight sparks, homing, and parry reflection.

@export var kind: String = "ice"
@export var speed: float = 11.0
@export var turn_rate: float = 1.6
@export var lifetime: float = 4.2
@export var damage: float = 9.0

var direction: Vector3 = Vector3.FORWARD
var reflected: bool = false
var target_node: Node3D
var caster_node: Node3D
var visual_root: Node3D
var spin_speed: float = 8.0
var age: float = 0.0

var element_colors: Dictionary = {
	"chain": Color(0.72, 0.77, 0.86, 1.0),
	"wind": Color(0.298, 0.902, 0.651, 1.0),
	"bronze": Color(0.788, 0.514, 0.239, 1.0),
	"fire": Color(1.0, 0.42, 0.208, 1.0),
	"water": Color(0.231, 0.722, 1.0, 1.0),
	"ice": Color(0.498, 0.894, 1.0, 1.0),
	"smoke": Color(0.624, 0.482, 0.78, 1.0),
	"crystal": Color(0.239, 0.886, 1.0, 1.0),
	"dark": Color(0.541, 0.298, 1.0, 1.0),
	"antimagic": Color(1.0, 0.208, 0.337, 1.0),
}

func _ready() -> void:
	var shape: CollisionShape3D = CollisionShape3D.new()
	var sphere: SphereShape3D = SphereShape3D.new()
	sphere.radius = 0.85 if kind in ["dark", "antimagic"] else 0.62
	shape.shape = sphere
	add_child(shape)

	visual_root = Node3D.new()
	add_child(visual_root)
	_build_elemental_mesh()
	body_entered.connect(_on_body_entered)

func _build_elemental_mesh() -> void:
	var col: Color = element_colors.get(kind, Color.WHITE) as Color
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.albedo_color = col
	mat.emission_enabled = true
	mat.emission = col
	mat.emission_energy_multiplier = 2.2
	mat.roughness = 0.22

	match kind:
		"ice", "crystal":
			var spear: MeshInstance3D = MeshInstance3D.new()
			var cone: CylinderMesh = CylinderMesh.new()
			cone.top_radius = 0.02
			cone.bottom_radius = 0.28
			cone.height = 1.55
			cone.radial_segments = 6
			spear.mesh = cone
			spear.rotation_degrees.x = 90.0
			spear.material_override = mat
			visual_root.add_child(spear)
			spin_speed = 10.5
			for i: int in range(3):
				var shard: MeshInstance3D = MeshInstance3D.new()
				var s_mesh: BoxMesh = BoxMesh.new()
				s_mesh.size = Vector3(0.14, 0.14, 0.72)
				shard.mesh = s_mesh
				var a: float = float(i) * TAU / 3.0
				shard.position = Vector3(cos(a) * 0.45, sin(a) * 0.45, 0.1)
				shard.material_override = mat
				visual_root.add_child(shard)
		"dark", "antimagic":
			var arc: MeshInstance3D = MeshInstance3D.new()
			var torus: TorusMesh = TorusMesh.new()
			torus.inner_radius = 0.82
			torus.outer_radius = 1.18
			arc.mesh = torus
			arc.scale = Vector3(1.15, 0.26, 0.72)
			arc.material_override = mat
			visual_root.add_child(arc)
			spin_speed = 0.0
		_:
			var core: MeshInstance3D = MeshInstance3D.new()
			var s: SphereMesh = SphereMesh.new()
			s.radius = 0.42
			s.height = 0.84
			core.mesh = s
			core.material_override = mat
			visual_root.add_child(core)
			var ring: MeshInstance3D = MeshInstance3D.new()
			var t: TorusMesh = TorusMesh.new()
			t.inner_radius = 0.48
			t.outer_radius = 0.62
			ring.mesh = t
			ring.rotation_degrees.x = 75.0
			ring.material_override = mat
			visual_root.add_child(ring)
			spin_speed = 9.0

	var trail: CPUParticles3D = CPUParticles3D.new()
	var pm: SphereMesh = SphereMesh.new()
	pm.radius = 0.1
	pm.height = 0.2
	pm.radial_segments = 6
	pm.rings = 4
	var pmat: StandardMaterial3D = StandardMaterial3D.new()
	pmat.albedo_color = col
	pmat.emission_enabled = true
	pmat.emission = col
	pmat.emission_energy_multiplier = 2.0
	pmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	pm.material = pmat
	trail.mesh = pm
	trail.amount = 14
	trail.lifetime = 0.35
	trail.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	trail.emission_sphere_radius = 0.22
	trail.gravity = Vector3.ZERO
	trail.scale_amount_min = 0.55
	trail.scale_amount_max = 1.15
	add_child(trail)

func _physics_process(delta: float) -> void:
	age += delta
	if age >= lifetime:
		queue_free()
		return

	var aim_target: Node3D = caster_node if reflected else target_node
	if aim_target != null and is_instance_valid(aim_target):
		var desired: Vector3 = (aim_target.global_position + Vector3(0.0, 1.2, 0.0) - global_position).normalized()
		desired.y = 0.0
		if desired.length() > 0.01 and (reflected or turn_rate > 0.0):
			var rate: float = turn_rate * (2.6 if reflected else 1.0)
			direction = direction.lerp(desired.normalized(), clampf(rate * delta, 0.0, 1.0)).normalized()

	var spd_mult: float = 1.35 if reflected else 1.0
	global_position += direction * speed * spd_mult * delta
	if direction.length() > 0.01:
		look_at(global_position + direction, Vector3.UP)
	if spin_speed != 0.0:
		visual_root.rotate_z(spin_speed * (1.6 if reflected else 1.0) * delta)

func reflect(from_parry: bool, perfect: bool) -> void:
	if reflected:
		return
	reflected = true
	age = 0.0
	if perfect:
		damage *= 1.45
	elif from_parry:
		damage *= 1.2
	if caster_node != null and is_instance_valid(caster_node):
		direction = (caster_node.global_position - global_position).normalized()
		direction.y = 0.0
	else:
		direction = -direction
	GameState.add_hit_streak(16 if perfect else 10)
	GameState.banner_shown.emit("ANTI-MAGIC PARRY!" if perfect else "SPELL REFLECTED!")

func _on_body_entered(body: Node3D) -> void:
	if reflected and body == caster_node:
		if body.has_method("take_damage"):
			body.call("take_damage", damage)
		queue_free()
	elif not reflected and body == target_node:
		if body.has_method("take_damage"):
			body.call("take_damage", damage)
		queue_free()
