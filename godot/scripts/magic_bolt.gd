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

const ELEMENT_COLORS := {
	"wind": Color("#4ce6a6"),
	"bronze": Color("#c9833d"),
	"fire": Color("#ff6b35"),
	"water": Color("#3bb8ff"),
	"ice": Color("#7fe4ff"),
	"smoke": Color("#9f7bc7"),
	"crystal": Color("#3de2ff"),
	"dark": Color("#8a4cff"),
	"antimagic": Color("#ff3556"),
}

func _ready() -> void:
	var shape := CollisionShape3D.new()
	var sphere := SphereShape3D.new()
	sphere.radius = 0.85 if kind in ["dark", "antimagic"] else 0.62
	shape.shape = sphere
	add_child(shape)

	visual_root = Node3D.new()
	add_child(visual_root)
	_build_elemental_mesh()
	body_entered.connect(_on_body_entered)

func _build_elemental_mesh() -> void:
	var col: Color = ELEMENT_COLORS.get(kind, Color.WHITE)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = col
	mat.emission_enabled = true
	mat.emission = col
	mat.emission_energy_multiplier = 2.2
	mat.roughness = 0.22

	match kind:
		"ice", "crystal":
			var spear := MeshInstance3D.new()
			var cone := CylinderMesh.new()
			cone.top_radius = 0.02
			cone.bottom_radius = 0.28
			cone.height = 1.55
			cone.radial_segments = 6
			spear.mesh = cone
			spear.rotation_degrees.x = 90.0
			spear.material_override = mat
			visual_root.add_child(spear)
			spin_speed = 10.5
			for i in range(3):
				var shard := MeshInstance3D.new()
				var s_mesh := BoxMesh.new()
				s_mesh.size = Vector3(0.14, 0.14, 0.72)
				shard.mesh = s_mesh
				var a := float(i) * TAU / 3.0
				shard.position = Vector3(cos(a) * 0.45, sin(a) * 0.45, 0.1)
				shard.material_override = mat
				visual_root.add_child(shard)
		"dark", "antimagic":
			var arc := MeshInstance3D.new()
			var torus := TorusMesh.new()
			torus.inner_radius = 0.82
			torus.outer_radius = 1.18
			arc.mesh = torus
			arc.scale = Vector3(1.15, 0.26, 0.72)
			arc.material_override = mat
			visual_root.add_child(arc)
			spin_speed = 0.0
		_:
			var core := MeshInstance3D.new()
			var s := SphereMesh.new()
			s.radius = 0.42
			s.height = 0.84
			core.mesh = s
			core.material_override = mat
			visual_root.add_child(core)
			var ring := MeshInstance3D.new()
			var t := TorusMesh.new()
			t.inner_radius = 0.48
			t.outer_radius = 0.62
			ring.mesh = t
			ring.rotation_degrees.x = 75.0
			ring.material_override = mat
			visual_root.add_child(ring)
			spin_speed = 9.0

	# Lightweight glowing trail particles
	var trail := CPUParticles3D.new()
	var pm := SphereMesh.new()
	pm.radius = 0.1
	pm.height = 0.2
	pm.radial_segments = 6
	pm.rings = 4
	var pmat := StandardMaterial3D.new()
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

	var aim_target := caster_node if reflected else target_node
	if aim_target and is_instance_valid(aim_target):
		var desired := (aim_target.global_position + Vector3(0, 1.2, 0) - global_position).normalized()
		desired.y = 0.0
		if desired.length() > 0.01 and (reflected or turn_rate > 0.0):
			var rate := turn_rate * (2.6 if reflected else 1.0)
			direction = direction.lerp(desired.normalized(), clampf(rate * delta, 0.0, 1.0)).normalized()

	global_position += direction * speed * (1.35 if reflected else 1.0) * delta
	if direction.length() > 0.01:
		look_at(global_position + direction, Vector3.UP)
	if spin_speed != 0.0:
		visual_root.rotate_z(spin_speed * (1.6 if reflected else 1.0) * delta)

func reflect(from_parry: bool, perfect: bool) -> void:
	if reflected:
		return
	reflected = true
	age = 0.0
	damage *= 1.45 if perfect else (1.2 if from_parry else 1.0)
	if caster_node and is_instance_valid(caster_node):
		direction = (caster_node.global_position - global_position).normalized()
		direction.y = 0.0
	else:
		direction = -direction
	GameState.add_hit_streak(16 if perfect else 10)
	GameState.banner_shown.emit("ANTI-MAGIC PARRY!" if perfect else "SPELL REFLECTED!")

func _on_body_entered(body: Node) -> void:
	if reflected and body == caster_node:
		if body.has_method("take_damage"):
			body.take_damage(damage)
		queue_free()
	elif not reflected and body == target_node:
		if body.has_method("take_damage"):
			body.take_damage(damage)
		queue_free()
