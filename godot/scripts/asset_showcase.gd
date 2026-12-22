extends Node3D

## Interactive 3D viewer for all 44 bundled .glb characters, buildings, and props.
## Reads res://assets/models/manifest.json automatically. Drag mouse to orbit, scroll to zoom.

@onready var cam: Camera3D = $Camera3D
@onready var holder: Node3D = $ModelHolder

var entries: Array = []
var current_index: int = 0
var yaw: float = 0.45
var pitch: float = -0.24
var distance: float = 6.0
var focus_point: Vector3 = Vector3(0.0, 1.0, 0.0)
var dragging: bool = false

var info_label: Label
var list_btn_row: HBoxContainer

func _ready() -> void:
	_load_manifest()
	_build_ui()
	if entries.size() > 0:
		_show_entry(0)

func _load_manifest() -> void:
	var path: String = "res://assets/models/manifest.json"
	if not FileAccess.file_exists(path):
		return
	var text: String = FileAccess.get_file_as_string(path)
	var parsed = JSON.parse_string(text)
	if parsed is Dictionary:
		var d: Dictionary = parsed as Dictionary
		if d.has("assets"):
			entries = d["assets"] as Array

func _make_style(bg: Color, border: Color) -> StyleBoxFlat:
	var st: StyleBoxFlat = StyleBoxFlat.new()
	st.bg_color = bg
	st.border_color = border
	st.border_width_left = 1
	st.border_width_right = 1
	st.border_width_top = 1
	st.border_width_bottom = 1
	st.corner_radius_top_left = 5
	st.corner_radius_top_right = 5
	st.corner_radius_bottom_left = 5
	st.corner_radius_bottom_right = 5
	st.content_margin_left = 12.0
	st.content_margin_right = 12.0
	st.content_margin_top = 6.0
	st.content_margin_bottom = 6.0
	return st

func _style_btn(btn: Button, accent: bool = false) -> void:
	var n_bg: Color = Color(0.55, 0.09, 0.17, 0.92) if accent else Color(0.06, 0.08, 0.12, 0.86)
	var n_br: Color = Color(0.92, 0.74, 0.36, 0.95) if accent else Color(0.76, 0.60, 0.30, 0.78)
	var h_bg: Color = Color(0.72, 0.14, 0.24, 0.98) if accent else Color(0.15, 0.18, 0.26, 0.96)
	btn.add_theme_stylebox_override("normal", _make_style(n_bg, n_br))
	btn.add_theme_stylebox_override("hover", _make_style(h_bg, Color(1.0, 0.84, 0.45, 1.0)))
	btn.add_theme_stylebox_override("pressed", _make_style(h_bg, Color(1.0, 0.84, 0.45, 1.0)))
	btn.add_theme_stylebox_override("focus", _make_style(h_bg, Color(1.0, 0.84, 0.45, 1.0)))
	btn.add_theme_color_override("font_color", Color(0.98, 0.94, 0.84, 1.0))
	btn.add_theme_font_size_override("font_size", 13)

func _build_ui() -> void:
	var layer: CanvasLayer = CanvasLayer.new()
	add_child(layer)

	var top: HBoxContainer = HBoxContainer.new()
	top.position = Vector2(16.0, 14.0)
	top.add_theme_constant_override("separation", 8)
	layer.add_child(top)

	var menu_btn: Button = Button.new()
	menu_btn.text = "< Main Menu"
	_style_btn(menu_btn, true)
	menu_btn.pressed.connect(_on_menu_pressed)
	top.add_child(menu_btn)

	var back_btn: Button = Button.new()
	back_btn.text = "Play Arena"
	_style_btn(back_btn, false)
	back_btn.pressed.connect(_on_back_pressed)
	top.add_child(back_btn)

	var prev_btn: Button = Button.new()
	prev_btn.text = "< Prev"
	_style_btn(prev_btn, false)
	prev_btn.pressed.connect(_on_step_pressed.bind(-1))
	top.add_child(prev_btn)

	var next_btn: Button = Button.new()
	next_btn.text = "Next >"
	_style_btn(next_btn, false)
	next_btn.pressed.connect(_on_step_pressed.bind(1))
	top.add_child(next_btn)

	var info_panel: PanelContainer = PanelContainer.new()
	info_panel.position = Vector2(16.0, 56.0)
	info_panel.add_theme_stylebox_override("panel", _make_style(Color(0.05, 0.07, 0.11, 0.84), Color(0.84, 0.66, 0.28, 0.88)))
	layer.add_child(info_panel)

	info_label = Label.new()
	info_label.add_theme_font_size_override("font_size", 13)
	info_label.add_theme_color_override("font_color", Color(0.96, 0.93, 0.84, 1.0))
	info_panel.add_child(info_label)

	list_btn_row = HBoxContainer.new()
	list_btn_row.anchor_top = 1.0
	list_btn_row.anchor_bottom = 1.0
	list_btn_row.offset_left = 16.0
	list_btn_row.offset_top = -50.0
	list_btn_row.offset_bottom = -14.0
	list_btn_row.add_theme_constant_override("separation", 8)
	layer.add_child(list_btn_row)

	var cats: Array[String] = ["characters", "buildings", "props"]
	for cat: String in cats:
		var b: Button = Button.new()
		b.text = cat.capitalize()
		_style_btn(b, false)
		b.pressed.connect(_on_cat_pressed.bind(cat))
		list_btn_row.add_child(b)

func _on_menu_pressed() -> void:
	get_tree().change_scene_to_file("res://scenes/main_menu.tscn")

func _on_back_pressed() -> void:
	get_tree().change_scene_to_file("res://scenes/main.tscn")

func _on_step_pressed(dir: int) -> void:
	_step(dir)

func _on_cat_pressed(cat: String) -> void:
	_jump_category(cat)

func _jump_category(cat: String) -> void:
	for i: int in range(entries.size()):
		var item: Dictionary = entries[i] as Dictionary
		if str(item.get("category", "")) == cat:
			_show_entry(i)
			return

func _step(dir: int) -> void:
	if entries.is_empty():
		return
	current_index = posmod(current_index + dir, entries.size())
	_show_entry(current_index)

func _show_entry(idx: int) -> void:
	current_index = idx
	for c: Node in holder.get_children():
		c.queue_free()

	var e: Dictionary = entries[idx] as Dictionary
	var file_path: String = str(e.get("file", ""))
	if ResourceLoader.exists(file_path):
		var packed: PackedScene = load(file_path) as PackedScene
		if packed != null:
			var inst: Node = packed.instantiate()
			holder.add_child(inst)

	var sz: Array = e.get("size", [2.0, 2.0, 2.0]) as Array
	var max_dim: float = maxf(float(sz[0]), maxf(float(sz[1]), float(sz[2])))
	focus_point = Vector3(0.0, float(sz[1]) * 0.42, 0.0)
	distance = clampf(max_dim * 1.45, 3.2, 110.0)
	var kb: float = float(e.get("bytes", 0)) / 1024.0
	info_label.text = "[%d/%d] %s / %s  |  %d meshes | %d tris | %.1f KB  (Drag to orbit, scroll to zoom)" % [
		idx + 1,
		entries.size(),
		str(e.get("category", "")).to_upper(),
		str(e.get("id", "")),
		int(e.get("meshes", 0)),
		int(e.get("triangles", 0)),
		kb,
	]

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseButton:
		var mb: InputEventMouseButton = event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_LEFT:
			dragging = mb.pressed
		elif mb.button_index == MOUSE_BUTTON_WHEEL_UP and mb.pressed:
			distance = maxf(1.8, distance * 0.88)
		elif mb.button_index == MOUSE_BUTTON_WHEEL_DOWN and mb.pressed:
			distance = minf(180.0, distance * 1.14)
	elif event is InputEventMouseMotion and dragging:
		var mm: InputEventMouseMotion = event as InputEventMouseMotion
		yaw -= mm.relative.x * 0.008
		pitch = clampf(pitch - mm.relative.y * 0.006, -1.25, 0.35)
	elif event is InputEventKey:
		var ke: InputEventKey = event as InputEventKey
		if ke.pressed:
			if ke.keycode == KEY_LEFT:
				_step(-1)
			elif ke.keycode == KEY_RIGHT:
				_step(1)

func _process(_delta: float) -> void:
	var offset: Vector3 = Vector3(
		cos(pitch) * sin(yaw) * distance,
		-sin(pitch) * distance,
		cos(pitch) * cos(yaw) * distance
	)
	cam.global_position = focus_point + offset
	cam.look_at(focus_point, Vector3.UP)
