extends Node3D

## Floating, glowing, orbiting anime grimoire companion for Godot 4.8.
## Uses the real bundled five_leaf_grimoire.glb (Asta) and four_leaf_grimoire.glb (Yuno),
## and sculpted attribute-colored grimoire tomes with glowing magic rune rings for all other mages.

var book_holder: Node3D = null
var rune_ring: MeshInstance3D = null
var aura_light: OmniLight3D = null
var aura_mat: StandardMaterial3D = null

var base_offset: Vector3 = Vector3(-0.78, 1.48, -0.25)
var hover_phase: float = 0.0
var cast_pulse: float = 0.0
var surge_active: bool = false
var owner_id: String = "asta"
var base_color: Color = Color(1.0, 0.20, 0.34, 1.0)

var char_palette: Dictionary = {
	"asta": [Color(0.08, 0.07, 0.09, 1.0), Color(1.0, 0.18, 0.34, 1.0)],
	"yuno": [Color(0.14, 0.50, 0.32, 1.0), Color(0.30, 0.92, 0.66, 1.0)],
	"noelle": [Color(0.14, 0.38, 0.66, 1.0), Color(0.28, 0.78, 1.0, 1.0)],
	"magna": [Color(0.58, 0.18, 0.10, 1.0), Color(1.0, 0.44, 0.18, 1.0)],
	"luck": [Color(0.18, 0.48, 0.62, 1.0), Color(0.45, 0.94, 1.0, 1.0)],
	"vanessa": [Color(0.48, 0.16, 0.36, 1.0), Color(0.95, 0.36, 0.68, 1.0)],
	"finral": [Color(0.22, 0.46, 0.42, 1.0), Color(0.44, 0.92, 0.80, 1.0)],
	"yami": [Color(0.12, 0.10, 0.20, 1.0), Color(0.56, 0.30, 1.0, 1.0)],
	"heath": [Color(0.26, 0.52, 0.72, 1.0), Color(0.52, 0.90, 1.0, 1.0)],
	"revchi": [Color(0.26, 0.29, 0.34, 1.0), Color(0.74, 0.80, 0.90, 1.0)],
	"sekke": [Color(0.46, 0.34, 0.18, 1.0), Color(0.84, 0.60, 0.28, 1.0)],
	"lotus": [Color(0.28, 0.22, 0.38, 1.0), Color(0.70, 0.56, 0.88, 1.0)],
	"mars": [Color(0.18, 0.46, 0.60, 1.0), Color(0.28, 0.90, 1.0, 1.0)],
	"klaus": [Color(0.32, 0.38, 0.44, 1.0), Color(0.76, 0.84, 0.92, 1.0)],
	"mimosa": [Color(0.28, 0.54, 0.24, 1.0), Color(0.68, 0.94, 0.42, 1.0)],
	"lily": [Color(0.18, 0.40, 0.62, 1.0), Color(0.44, 0.82, 1.0, 1.0)],
	"orsi": [Color(0.42, 0.26, 0.16, 1.0), Color(0.95, 0.58, 0.26, 1.0)],
	"tower_master": [Color(0.36, 0.28, 0.22, 1.0), Color(0.94, 0.78, 0.38, 1.0)],
}

func setup(char_id: String, side_sign: float = -1.0) -> void:
	owner_id = char_id
	base_offset = Vector3(side_sign * 0.78, 1.50, -0.22)
	hover_phase = randf() * TAU

	var cols_var: Variant = char_palette.get(char_id, [Color(0.20, 0.28, 0.44, 1.0), Color(0.92, 0.74, 0.34, 1.0)])
	var cover_col: Color = Color(0.20, 0.28, 0.44, 1.0)
	base_color = Color(0.92, 0.74, 0.34, 1.0)
	if cols_var is Array:
		var cols: Array = cols_var
		if cols.size() >= 2:
			cover_col = cols[0]
			base_color = cols[1]

	position = base_offset

	book_holder = Node3D.new()
	add_child(book_holder)

	var glb_path: String = ""
	if char_id == "asta":
		glb_path = "res://assets/models/props/five_leaf_grimoire.glb"
	elif char_id == "yuno":
		glb_path = "res://assets/models/props/four_leaf_grimoire.glb"

	if glb_path != "" and ResourceLoader.exists(glb_path):
		var res: Resource = ResourceLoader.load(glb_path)
		if res is PackedScene:
			var packed: PackedScene = res
			var inst: Node = packed.instantiate()
			if inst is Node3D:
				var book: Node3D = inst
				book.scale = Vector3.ONE * 0.42
				book_holder.add_child(book)
	else:
		_build_stylized_tome(cover_col, base_color)

	# Glowing magic rune ring behind/around the floating grimoire
	rune_ring = MeshInstance3D.new()
	var tm: TorusMesh = TorusMesh.new()
	tm.inner_radius = 0.38
	tm.outer_radius = 0.44
	tm.rings = 24
	tm.ring_segments = 8
	rune_ring.mesh = tm
	aura_mat = StandardMaterial3D.new()
	aura_mat.albedo_color = Color(base_color.r, base_color.g, base_color.b, 0.78)
	aura_mat.emission_enabled = true
	aura_mat.emission = base_color
	aura_mat.emission_energy_multiplier = 2.0
	aura_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	aura_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	rune_ring.material_override = aura_mat
	add_child(rune_ring)

	aura_light = OmniLight3D.new()
	aura_light.light_color = base_color
	aura_light.light_energy = 0.65
	aura_light.omni_range = 3.2
	add_child(aura_light)

func _build_stylized_tome(cover_col: Color, glow_col: Color) -> void:
	var cover_mat: StandardMaterial3D = StandardMaterial3D.new()
	cover_mat.albedo_color = cover_col
	cover_mat.roughness = 0.42
	cover_mat.metallic = 0.25

	var trim_mat: StandardMaterial3D = StandardMaterial3D.new()
	trim_mat.albedo_color = Color(0.92, 0.76, 0.34, 1.0)
	trim_mat.metallic = 0.82
	trim_mat.roughness = 0.24

	var page_mat: StandardMaterial3D = StandardMaterial3D.new()
	page_mat.albedo_color = Color(0.96, 0.93, 0.84, 1.0)
	page_mat.roughness = 0.85

	var gem_mat: StandardMaterial3D = StandardMaterial3D.new()
	gem_mat.albedo_color = glow_col
	gem_mat.emission_enabled = true
	gem_mat.emission = glow_col
	gem_mat.emission_energy_multiplier = 2.2
	gem_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED

	var left_cov: MeshInstance3D = MeshInstance3D.new()
	var lb: BoxMesh = BoxMesh.new()
	lb.size = Vector3(0.24, 0.42, 0.03)
	left_cov.mesh = lb
	left_cov.position = Vector3(-0.11, 0.0, 0.0)
	left_cov.rotation.y = 0.42
	left_cov.material_override = cover_mat
	book_holder.add_child(left_cov)

	var right_cov: MeshInstance3D = MeshInstance3D.new()
	var rb: BoxMesh = BoxMesh.new()
	rb.size = Vector3(0.24, 0.42, 0.03)
	right_cov.mesh = rb
	right_cov.position = Vector3(0.11, 0.0, 0.0)
	right_cov.rotation.y = -0.42
	right_cov.material_override = cover_mat
	book_holder.add_child(right_cov)

	var pages_l: MeshInstance3D = MeshInstance3D.new()
	var pbm: BoxMesh = BoxMesh.new()
	pbm.size = Vector3(0.20, 0.36, 0.04)
	pages_l.mesh = pbm
	pages_l.position = Vector3(-0.10, 0.0, 0.025)
	pages_l.rotation.y = 0.38
	pages_l.material_override = page_mat
	book_holder.add_child(pages_l)

	var pages_r: MeshInstance3D = MeshInstance3D.new()
	pages_r.mesh = pbm
	pages_r.position = Vector3(0.10, 0.0, 0.025)
	pages_r.rotation.y = -0.38
	pages_r.material_override = page_mat
	book_holder.add_child(pages_r)

	var spine: MeshInstance3D = MeshInstance3D.new()
	var spm: BoxMesh = BoxMesh.new()
	spm.size = Vector3(0.06, 0.44, 0.06)
	spine.mesh = spm
	spine.material_override = trim_mat
	book_holder.add_child(spine)

	var sigil: MeshInstance3D = MeshInstance3D.new()
	var sm: SphereMesh = SphereMesh.new()
	sm.radius = 0.055
	sm.height = 0.11
	sigil.mesh = sm
	sigil.position = Vector3(0.0, 0.0, 0.09)
	sigil.material_override = gem_mat
	book_holder.add_child(sigil)

func pulse_cast(duration: float = 1.2) -> void:
	cast_pulse = maxf(cast_pulse, duration)

func set_surge(active: bool) -> void:
	surge_active = active

func _process(delta: float) -> void:
	hover_phase += delta
	cast_pulse = maxf(0.0, cast_pulse - delta)
	var flare: float = clampf(cast_pulse, 0.0, 1.0)
	if surge_active:
		flare = maxf(flare, 0.65 + sin(hover_phase * 8.0) * 0.25)

	position = base_offset + Vector3(
		sin(hover_phase * 1.4) * 0.08,
		sin(hover_phase * 2.5) * 0.11 + flare * 0.14,
		-flare * 0.45
	)
	if book_holder != null:
		book_holder.rotation.y = sin(hover_phase * 1.6) * 0.25 + flare * 0.35
		book_holder.rotation.x = -0.22 - flare * 0.18
		var scl: float = 1.0 + flare * 0.26
		book_holder.scale = Vector3.ONE * scl

	if rune_ring != null:
		rune_ring.rotation.z += delta * (1.2 + flare * 5.0)
		var rs: float = 0.78 + flare * 0.65 + sin(hover_phase * 3.0) * 0.05
		rune_ring.scale = Vector3.ONE * rs
	if aura_mat != null:
		aura_mat.emission_energy_multiplier = 1.4 + flare * 2.8
		aura_mat.albedo_color = Color(base_color.r, base_color.g, base_color.b, 0.42 + flare * 0.50)
	if aura_light != null:
		aura_light.light_energy = 0.45 + flare * 2.2
