extends Node3D

## Interactive 3D viewer for all 55 exported .glb characters, arenas, buildings, and props.
## Reads res://assets/models/manifest.json automatically. Drag mouse to orbit, scroll to zoom.

@onready var cam: Camera3D = $Camera3D
@onready var holder: Node3D = $ModelHolder

var entries: Array = []
var current_index: int = 0
var yaw: float = 0.45
var pitch: float = -0.24
var distance: float = 6.0
var focus_point: Vector3 = Vector3(0, 1.0, 0)
var dragging: bool = false

var info_label: Label
var list_btn_row: HBoxContainer

func _ready() -> void:
	_load_manifest()
	_build_ui()
	if entries.size() > 0:
		_show_entry(0)

func _load_manifest() -> void:
	var path := "res://assets/models/manifest.json"
	if not FileAccess.file_exists(path):
		return
	var text := FileAccess.get_file_as_string(path)
	var parsed = JSON.parse_string(text)
	if parsed is Dictionary and parsed.has("assets"):
		entries = parsed["assets"]

func _build_ui() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)

	var top := HBoxContainer.new()
	top.position = Vector2(16, 14)
	layer.add_child(top)

	var back_btn := Button.new()
	back_btn.text = "← Back to Arena"
	back_btn.pressed.connect(func(): get_tree().change_scene_to_file("res://scenes/main.tscn"))
	top.add_child(back_btn)

	var prev_btn := Button.new()
	prev_btn.text = "◀ Prev"
	prev_btn.pressed.connect(func(): _step(-1))
	top.add_child(prev_btn)

	var next_btn := Button.new()
	next_btn.text = "Next ▶"
	next_btn.pressed.connect(func(): _step(1))
	top.add_child(next_btn)

	info_label = Label.new()
	info_label.position = Vector2(16, 56)
	layer.add_child(info_label)

	list_btn_row = HBoxContainer.new()
	list_btn_row.anchor_top = 1.0
	list_btn_row.anchor_bottom = 1.0
	list_btn_row.offset_left = 16
	list_btn_row.offset_top = -48
	list_btn_row.offset_bottom = -12
	layer.add_child(list_btn_row)

	for cat in ["characters", "buildings", "arenas", "props"]:
		var b := Button.new()
		b.text = cat.capitalize()
		b.pressed.connect(func(): _jump_category(cat))
		list_btn_row.add_child(b)

func _jump_category(cat: String) -> void:
	for i in range(entries.size()):
		if entries[i].get("category", "") == cat:
			_show_entry(i)
			return

func _step(dir: int) -> void:
	if entries.is_empty():
		return
	current_index = posmod(current_index + dir, entries.size())
	_show_entry(current_index)

func _show_entry(idx: int) -> void:
	current_index = idx
	for c in holder.get_children():
		c.queue_free()

	var e: Dictionary = entries[idx]
	var file_path: String = e.get("file", "")
	if ResourceLoader.exists(file_path):
		var packed := load(file_path) as PackedScene
		if packed:
			var inst := packed.instantiate()
			holder.add_child(inst)

	var sz: Array = e.get("size", [2.0, 2.0, 2.0])
	var max_dim := maxf(float(sz[0]), maxf(float(sz[1]), float(sz[2])))
	focus_point = Vector3(0.0, float(sz[1]) * 0.42, 0.0)
	distance = clampf(max_dim * 1.45, 3.2, 110.0)
	var kb := float(e.get("bytes", 0)) / 1024.0
	info_label.text = "[%d/%d] %s / %s  ·  %d meshes · %d tris · %.1f KB  (Drag to orbit, scroll to zoom)" % [
		idx + 1,
		entries.size(),
		e.get("category", "").to_upper(),
		e.get("id", ""),
		int(e.get("meshes", 0)),
		int(e.get("triangles", 0)),
		kb,
	]

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseButton:
		if event.button_index == MOUSE_BUTTON_LEFT:
			dragging = event.pressed
		elif event.button_index == MOUSE_BUTTON_WHEEL_UP and event.pressed:
			distance = maxf(1.8, distance * 0.88)
		elif event.button_index == MOUSE_BUTTON_WHEEL_DOWN and event.pressed:
			distance = minf(180.0, distance * 1.14)
	elif event is InputEventMouseMotion and dragging:
		yaw -= event.relative.x * 0.008
		pitch = clampf(pitch - event.relative.y * 0.006, -1.25, 0.35)
	elif event is InputEventKey and event.pressed:
		if event.keycode == KEY_LEFT:
			_step(-1)
		elif event.keycode == KEY_RIGHT:
			_step(1)

func _process(_delta: float) -> void:
	var offset := Vector3(
		cos(pitch) * sin(yaw) * distance,
		-sin(pitch) * distance,
		cos(pitch) * cos(yaw) * distance
	)
	cam.global_position = focus_point + offset
	cam.look_at(focus_point, Vector3.UP)
