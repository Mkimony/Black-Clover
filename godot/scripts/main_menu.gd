extends Node3D

## Live 3D Main Menu for Clover Chronicle 3D (Godot 4.8).
## Features a slow orbiting 3D showcase of Saussy Village, Hage Village, or Royal Capital
## with Asta standing at center stage, plus a custom dark-obsidian & gold anime menu UI.

@onready var world_env: WorldEnvironment = $WorldEnvironment
@onready var backdrop: Node3D = $Backdrop
@onready var hero_holder: Node3D = $HeroHolder
@onready var cam: Camera3D = $Camera3D

var orbit_angle: float = 0.25
var backdrop_index: int = 0
var backdrop_list: Array[String] = ["saussy_village", "hage_village", "royal_capital"]
var arc_panel: PanelContainer = null
var location_label: Label = null
var menu_buttons_col: VBoxContainer = null

func _ready() -> void:
	Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE)
	_load_hero()
	_load_backdrop(backdrop_list[backdrop_index])
	_build_ui()

func _make_panel_style(bg: Color, border: Color, border_w: int = 1, radius: int = 6) -> StyleBoxFlat:
	var st: StyleBoxFlat = StyleBoxFlat.new()
	st.bg_color = bg
	st.border_color = border
	st.border_width_left = border_w
	st.border_width_right = border_w
	st.border_width_top = border_w
	st.border_width_bottom = border_w
	st.corner_radius_top_left = radius
	st.corner_radius_top_right = radius
	st.corner_radius_bottom_left = radius
	st.corner_radius_bottom_right = radius
	st.content_margin_left = 18.0
	st.content_margin_right = 18.0
	st.content_margin_top = 14.0
	st.content_margin_bottom = 14.0
	return st

func _style_button(btn: Button, accent: bool = false) -> void:
	var n_bg: Color = Color(0.06, 0.08, 0.12, 0.84)
	var n_br: Color = Color(0.72, 0.57, 0.30, 0.75)
	var n_bw: int = 1
	var h_bg: Color = Color(0.14, 0.17, 0.24, 0.94)
	var p_bg: Color = Color(0.09, 0.11, 0.16, 0.98)
	var f_sz: int = 15
	if accent:
		n_bg = Color(0.55, 0.08, 0.16, 0.92)
		n_br = Color(0.92, 0.74, 0.36, 0.95)
		n_bw = 2
		h_bg = Color(0.74, 0.12, 0.22, 0.96)
		p_bg = Color(0.38, 0.05, 0.12, 0.98)
		f_sz = 18
	var normal: StyleBoxFlat = _make_panel_style(n_bg, n_br, n_bw, 5)
	var hover: StyleBoxFlat = _make_panel_style(h_bg, Color(1.0, 0.84, 0.45, 1.0), 2, 5)
	var pressed: StyleBoxFlat = _make_panel_style(p_bg, Color(1.0, 0.84, 0.45, 1.0), 2, 5)
	btn.add_theme_stylebox_override("normal", normal)
	btn.add_theme_stylebox_override("hover", hover)
	btn.add_theme_stylebox_override("pressed", pressed)
	btn.add_theme_stylebox_override("focus", hover)
	btn.add_theme_color_override("font_color", Color(0.98, 0.94, 0.84, 1.0))
	btn.add_theme_color_override("font_hover_color", Color(1.0, 0.98, 0.92, 1.0))
	btn.add_theme_font_size_override("font_size", f_sz)

func _load_hero() -> void:
	for c: Node in hero_holder.get_children():
		c.queue_free()
	var path: String = "res://assets/models/characters/asta.glb"
	if ResourceLoader.exists(path):
		var res: Resource = ResourceLoader.load(path)
		if res is PackedScene:
			var packed: PackedScene = res
			var inst: Node = packed.instantiate()
			if inst is Node3D:
				var hero: Node3D = inst
				hero.rotation.y = 0.28
				hero_holder.add_child(hero)

func _load_backdrop(scene_id: String) -> void:
	backdrop.call("setup_scene", scene_id, world_env)
	if location_label != null:
		var nice_names: Dictionary = {
			"saussy_village": "SAUSSY VILLAGE",
			"hage_village": "HAGE VILLAGE",
			"royal_capital": "ROYAL CAPITAL",
		}
		location_label.text = str(nice_names.get(scene_id, scene_id.to_upper()))

func _build_ui() -> void:
	var layer: CanvasLayer = CanvasLayer.new()
	add_child(layer)

	# Subtle left dark vignette so typography reads crisply over snowy Saussy Village
	var scrim: ColorRect = ColorRect.new()
	scrim.anchor_right = 0.56
	scrim.anchor_bottom = 1.0
	scrim.color = Color(0.03, 0.04, 0.07, 0.42)
	scrim.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(scrim)

	# Top-left Title & Navigation Stack
	var left_wrap: VBoxContainer = VBoxContainer.new()
	left_wrap.position = Vector2(58.0, 74.0)
	left_wrap.custom_minimum_size = Vector2(360.0, 0.0)
	left_wrap.add_theme_constant_override("separation", 10)
	layer.add_child(left_wrap)

	var eyebrow: Label = Label.new()
	eyebrow.text = "BLACK CLOVER FAN ARENA"
	eyebrow.add_theme_font_size_override("font_size", 12)
	eyebrow.add_theme_color_override("font_color", Color(0.92, 0.75, 0.38, 0.92))
	left_wrap.add_child(eyebrow)

	var title_lbl: Label = Label.new()
	title_lbl.text = "CLOVER CHRONICLE"
	title_lbl.add_theme_font_size_override("font_size", 42)
	title_lbl.add_theme_color_override("font_color", Color(0.98, 0.95, 0.88, 1.0))
	title_lbl.add_theme_color_override("font_shadow_color", Color(0.02, 0.03, 0.06, 0.92))
	title_lbl.add_theme_constant_override("shadow_offset_x", 0)
	title_lbl.add_theme_constant_override("shadow_offset_y", 3)
	left_wrap.add_child(title_lbl)

	var gold_bar: ColorRect = ColorRect.new()
	gold_bar.custom_minimum_size = Vector2(220.0, 3.0)
	gold_bar.color = Color(0.86, 0.67, 0.28, 0.95)
	left_wrap.add_child(gold_bar)

	var sub_lbl: Label = Label.new()
	sub_lbl.text = "3D ACTION EDITION"
	sub_lbl.add_theme_font_size_override("font_size", 14)
	sub_lbl.add_theme_color_override("font_color", Color(0.95, 0.32, 0.42, 0.95))
	left_wrap.add_child(sub_lbl)

	var spacer: Control = Control.new()
	spacer.custom_minimum_size = Vector2(0.0, 18.0)
	left_wrap.add_child(spacer)

	menu_buttons_col = VBoxContainer.new()
	menu_buttons_col.add_theme_constant_override("separation", 10)
	left_wrap.add_child(menu_buttons_col)

	var play_btn: Button = Button.new()
	play_btn.text = "PLAY  -  SAUSSY SHOWDOWN"
	play_btn.custom_minimum_size = Vector2(300.0, 50.0)
	_style_button(play_btn, true)
	play_btn.pressed.connect(_start_match.bind("heath", "saussy_village"))
	menu_buttons_col.add_child(play_btn)

	var arc_btn: Button = Button.new()
	arc_btn.text = "ARC & ARENA SELECT"
	arc_btn.custom_minimum_size = Vector2(300.0, 44.0)
	_style_button(arc_btn, false)
	arc_btn.pressed.connect(_toggle_arc_panel)
	menu_buttons_col.add_child(arc_btn)

	var gallery_btn: Button = Button.new()
	gallery_btn.text = "3D MODEL GALLERY  (44)"
	gallery_btn.custom_minimum_size = Vector2(300.0, 44.0)
	_style_button(gallery_btn, false)
	gallery_btn.pressed.connect(_open_gallery)
	menu_buttons_col.add_child(gallery_btn)

	var quit_btn: Button = Button.new()
	quit_btn.text = "QUIT"
	quit_btn.custom_minimum_size = Vector2(300.0, 40.0)
	_style_button(quit_btn, false)
	quit_btn.pressed.connect(_quit_game)
	menu_buttons_col.add_child(quit_btn)

	# Arc Select Popover Panel (hidden until clicked)
	arc_panel = PanelContainer.new()
	arc_panel.position = Vector2(400.0, 178.0)
	arc_panel.custom_minimum_size = Vector2(340.0, 0.0)
	arc_panel.visible = false
	arc_panel.add_theme_stylebox_override("panel", _make_panel_style(Color(0.05, 0.07, 0.11, 0.92), Color(0.84, 0.66, 0.28, 0.9), 2, 8))
	layer.add_child(arc_panel)

	var arc_box: VBoxContainer = VBoxContainer.new()
	arc_box.add_theme_constant_override("separation", 8)
	arc_panel.add_child(arc_box)

	var arc_title: Label = Label.new()
	arc_title.text = "SELECT BATTLE / ARENA"
	arc_title.add_theme_font_size_override("font_size", 14)
	arc_title.add_theme_color_override("font_color", Color(0.92, 0.75, 0.38, 1.0))
	arc_box.add_child(arc_title)

	var presets: Array = [
		["Heath Grice  -  Saussy Village", "heath", "saussy_village"],
		["Magna Swing  -  Colosseum", "magna", "colosseum"],
		["Sekke Bronzazza  -  Colosseum", "sekke", "colosseum"],
		["Yami Sukehiro  -  Black Bulls", "yami", "bulls_exterior"],
		["Lotus Whomalt  -  Dungeon", "lotus", "dungeon"],
		["Mars  -  Ancient Dungeon", "mars", "dungeon"],
		["Hage Village Tour", "sekke", "hage_village"],
		["Royal Capital Tour", "magna", "royal_capital"],
	]
	for i: int in range(presets.size()):
		if presets[i] is Array:
			var p: Array = presets[i]
			var b: Button = Button.new()
			b.text = str(p[0])
			b.custom_minimum_size = Vector2(300.0, 36.0)
			_style_button(b, false)
			b.pressed.connect(_start_match.bind(str(p[1]), str(p[2])))
			arc_box.add_child(b)

	# Bottom-Left Backdrop Switcher Pill
	var loc_row: HBoxContainer = HBoxContainer.new()
	loc_row.anchor_top = 1.0
	loc_row.anchor_bottom = 1.0
	loc_row.offset_left = 58.0
	loc_row.offset_top = -62.0
	loc_row.offset_bottom = -22.0
	loc_row.add_theme_constant_override("separation", 8)
	layer.add_child(loc_row)

	var prev_loc: Button = Button.new()
	prev_loc.text = "<"
	prev_loc.custom_minimum_size = Vector2(36.0, 34.0)
	_style_button(prev_loc, false)
	prev_loc.pressed.connect(_cycle_backdrop.bind(-1))
	loc_row.add_child(prev_loc)

	location_label = Label.new()
	location_label.text = "SAUSSY VILLAGE"
	location_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	location_label.add_theme_font_size_override("font_size", 13)
	location_label.add_theme_color_override("font_color", Color(0.95, 0.88, 0.72, 0.95))
	loc_row.add_child(location_label)

	var next_loc: Button = Button.new()
	next_loc.text = ">"
	next_loc.custom_minimum_size = Vector2(36.0, 34.0)
	_style_button(next_loc, false)
	next_loc.pressed.connect(_cycle_backdrop.bind(1))
	loc_row.add_child(next_loc)

	# Bottom-Right Minimal Controls Strip
	var ctrl_panel: PanelContainer = PanelContainer.new()
	ctrl_panel.anchor_left = 1.0
	ctrl_panel.anchor_right = 1.0
	ctrl_panel.anchor_top = 1.0
	ctrl_panel.anchor_bottom = 1.0
	ctrl_panel.offset_left = -470.0
	ctrl_panel.offset_right = -28.0
	ctrl_panel.offset_top = -58.0
	ctrl_panel.offset_bottom = -20.0
	ctrl_panel.add_theme_stylebox_override("panel", _make_panel_style(Color(0.05, 0.07, 0.11, 0.76), Color(0.76, 0.60, 0.28, 0.55), 1, 5))
	layer.add_child(ctrl_panel)

	var ctrl_lbl: Label = Label.new()
	ctrl_lbl.text = "WASD Move   |   LMB Slash   |   F/RMB Parry   |   Space Dodge   |   Q Wave   |   R Dash"
	ctrl_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	ctrl_lbl.add_theme_font_size_override("font_size", 11)
	ctrl_lbl.add_theme_color_override("font_color", Color(0.86, 0.84, 0.78, 0.92))
	ctrl_panel.add_child(ctrl_lbl)

func _cycle_backdrop(dir: int) -> void:
	backdrop_index = posmod(backdrop_index + dir, backdrop_list.size())
	_load_backdrop(backdrop_list[backdrop_index])

func _toggle_arc_panel() -> void:
	if arc_panel != null:
		arc_panel.visible = not arc_panel.visible

func _start_match(boss_id: String, arena_id: String) -> void:
	GameState.set("pending_boss_id", boss_id)
	GameState.set("pending_arena_id", arena_id)
	get_tree().change_scene_to_file("res://scenes/main.tscn")

func _open_gallery() -> void:
	get_tree().change_scene_to_file("res://scenes/asset_showcase.tscn")

func _quit_game() -> void:
	get_tree().quit()

func _process(delta: float) -> void:
	orbit_angle += delta * 0.11
	var radius: float = 9.2
	cam.global_position = Vector3(
		sin(orbit_angle) * radius - 1.2,
		2.85 + sin(orbit_angle * 0.7) * 0.25,
		cos(orbit_angle) * radius + 2.4
	)
	cam.look_at(Vector3(-0.9, 1.35, -1.8), Vector3.UP)
