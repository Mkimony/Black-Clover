extends Node3D

## Live 3D Main Menu for Clover Chronicle 3D (Godot 4.8).
## Launches in Hage Village (the real beginning with Grimoire Tower, Yuno, Orsi, Lily & Nash),
## includes NEW GAME (start from Ch. 1), CONTINUE STORY, full 7-chapter select,
## animated Asta hero pose, and custom vector 5-leaf clover emblem UI.

const CloverEmblemScript = preload("res://scripts/clover_emblem.gd")
const RigAnimatorScript = preload("res://scripts/rig_animator.gd")
const GrimoireScript = preload("res://scripts/grimoire_companion.gd")

@onready var world_env: WorldEnvironment = $WorldEnvironment
@onready var backdrop: Node3D = $Backdrop
@onready var hero_holder: Node3D = $HeroHolder
@onready var cam: Camera3D = $Camera3D

var orbit_angle: float = 0.22
var backdrop_index: int = 0
var backdrop_list: Array[String] = ["hage_village", "saussy_village", "royal_capital"]
var arc_panel: PanelContainer = null
var location_label: Label = null
var hero_rig: RefCounted = null

func _ready() -> void:
	Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE)
	_load_hero()
	_load_backdrop(backdrop_list[backdrop_index])
	_build_ui()

func _make_panel_style(bg: Color, border: Color, border_w: int = 1, radius: int = 6, pad_x: float = 18.0, pad_y: float = 12.0) -> StyleBoxFlat:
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
	st.content_margin_left = pad_x
	st.content_margin_right = pad_x
	st.content_margin_top = pad_y
	st.content_margin_bottom = pad_y
	return st

func _style_button(btn: Button, accent: bool = false, compact: bool = false) -> void:
	var n_bg: Color = Color(0.06, 0.08, 0.13, 0.86)
	var n_br: Color = Color(0.76, 0.60, 0.30, 0.78)
	var n_bw: int = 1
	var h_bg: Color = Color(0.15, 0.19, 0.28, 0.95)
	var p_bg: Color = Color(0.09, 0.12, 0.18, 0.98)
	var f_sz: int = 13 if compact else 15
	if accent:
		n_bg = Color(0.56, 0.08, 0.17, 0.94)
		n_br = Color(0.95, 0.78, 0.38, 0.98)
		n_bw = 2
		h_bg = Color(0.76, 0.12, 0.24, 0.98)
		p_bg = Color(0.40, 0.05, 0.12, 0.98)
		f_sz = 18
	var py: float = 7.0 if compact else 11.0
	var normal: StyleBoxFlat = _make_panel_style(n_bg, n_br, n_bw, 5, 16.0, py)
	var hover: StyleBoxFlat = _make_panel_style(h_bg, Color(1.0, 0.86, 0.48, 1.0), 2, 5, 16.0, py)
	var pressed: StyleBoxFlat = _make_panel_style(p_bg, Color(1.0, 0.86, 0.48, 1.0), 2, 5, 16.0, py)
	btn.add_theme_stylebox_override("normal", normal)
	btn.add_theme_stylebox_override("hover", hover)
	btn.add_theme_stylebox_override("pressed", pressed)
	btn.add_theme_stylebox_override("focus", hover)
	btn.add_theme_color_override("font_color", Color(0.98, 0.95, 0.86, 1.0))
	btn.add_theme_color_override("font_hover_color", Color(1.0, 0.99, 0.94, 1.0))
	btn.add_theme_font_size_override("font_size", f_sz)

func _load_hero() -> void:
	hero_rig = null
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
				hero_rig = RigAnimatorScript.new()
				hero_rig.call("bind_model", hero)
				var grim: Node3D = GrimoireScript.new()
				grim.call("setup", "asta", -1.0)
				hero_holder.add_child(grim)

func _load_backdrop(scene_id: String) -> void:
	backdrop.call("setup_scene", scene_id, world_env)
	if location_label != null:
		var nice_names: Dictionary = {
			"hage_village": "HAGE VILLAGE",
			"saussy_village": "SAUSSY VILLAGE",
			"royal_capital": "ROYAL CAPITAL",
		}
		location_label.text = str(nice_names.get(scene_id, scene_id.to_upper()))

func _build_ui() -> void:
	var layer: CanvasLayer = CanvasLayer.new()
	add_child(layer)

	# Soft atmospheric left scrim so the title & buttons stay crisp against bright skies
	var scrim: ColorRect = ColorRect.new()
	scrim.anchor_right = 0.52
	scrim.anchor_bottom = 1.0
	scrim.color = Color(0.03, 0.04, 0.08, 0.44)
	scrim.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(scrim)

	# Top gold hairline trim
	var top_trim: ColorRect = ColorRect.new()
	top_trim.anchor_right = 1.0
	top_trim.offset_bottom = 3.0
	top_trim.color = Color(0.86, 0.68, 0.28, 0.85)
	top_trim.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(top_trim)

	# Left Title & Navigation Stack
	var left_wrap: VBoxContainer = VBoxContainer.new()
	left_wrap.position = Vector2(56.0, 62.0)
	left_wrap.custom_minimum_size = Vector2(390.0, 0.0)
	left_wrap.add_theme_constant_override("separation", 10)
	layer.add_child(left_wrap)

	var brand_row: HBoxContainer = HBoxContainer.new()
	brand_row.add_theme_constant_override("separation", 14)
	left_wrap.add_child(brand_row)

	var crest: Control = CloverEmblemScript.new()
	crest.custom_minimum_size = Vector2(58.0, 58.0)
	brand_row.add_child(crest)

	var title_col: VBoxContainer = VBoxContainer.new()
	title_col.add_theme_constant_override("separation", 2)
	brand_row.add_child(title_col)

	var eyebrow: Label = Label.new()
	eyebrow.text = "BLACK CLOVER  •  FIVE-LEAF CHRONICLE"
	eyebrow.add_theme_font_size_override("font_size", 11)
	eyebrow.add_theme_color_override("font_color", Color(0.94, 0.76, 0.36, 0.96))
	title_col.add_child(eyebrow)

	var title_lbl: Label = Label.new()
	title_lbl.text = "CLOVER CHRONICLE"
	title_lbl.add_theme_font_size_override("font_size", 36)
	title_lbl.add_theme_color_override("font_color", Color(0.99, 0.96, 0.90, 1.0))
	title_lbl.add_theme_color_override("font_shadow_color", Color(0.02, 0.03, 0.06, 0.95))
	title_lbl.add_theme_constant_override("shadow_offset_x", 0)
	title_lbl.add_theme_constant_override("shadow_offset_y", 3)
	title_col.add_child(title_lbl)

	var gold_bar: ColorRect = ColorRect.new()
	gold_bar.custom_minimum_size = Vector2(310.0, 2.0)
	gold_bar.color = Color(0.88, 0.69, 0.30, 0.92)
	left_wrap.add_child(gold_bar)

	var sub_lbl: Label = Label.new()
	sub_lbl.text = "3D ANIME ACTION RPG  —  GODOT 4.8 EDITION"
	sub_lbl.add_theme_font_size_override("font_size", 12)
	sub_lbl.add_theme_color_override("font_color", Color(0.96, 0.36, 0.46, 0.96))
	left_wrap.add_child(sub_lbl)

	var spacer: Control = Control.new()
	spacer.custom_minimum_size = Vector2(0.0, 14.0)
	left_wrap.add_child(spacer)

	var new_btn: Button = Button.new()
	new_btn.text = "NEW GAME  —  START FROM CH. 1"
	new_btn.custom_minimum_size = Vector2(320.0, 52.0)
	_style_button(new_btn, true, false)
	new_btn.pressed.connect(_on_new_game)
	left_wrap.add_child(new_btn)

	var unlocked_var: Variant = GameState.get("unlocked_chapter")
	var unlocked: int = int(unlocked_var) if unlocked_var != null else 0
	if unlocked > 0:
		var cont_btn: Button = Button.new()
		cont_btn.text = "CONTINUE STORY  (CH. %d)" % (unlocked + 1)
		cont_btn.custom_minimum_size = Vector2(320.0, 44.0)
		_style_button(cont_btn, false, false)
		cont_btn.pressed.connect(_on_continue)
		left_wrap.add_child(cont_btn)

	var arc_btn: Button = Button.new()
	arc_btn.text = "CHAPTER & ARENA SELECT"
	arc_btn.custom_minimum_size = Vector2(320.0, 44.0)
	_style_button(arc_btn, false, false)
	arc_btn.pressed.connect(_toggle_arc_panel)
	left_wrap.add_child(arc_btn)

	var gallery_btn: Button = Button.new()
	gallery_btn.text = "3D CHARACTER & ASSET GALLERY"
	gallery_btn.custom_minimum_size = Vector2(320.0, 44.0)
	_style_button(gallery_btn, false, false)
	gallery_btn.pressed.connect(_open_gallery)
	left_wrap.add_child(gallery_btn)

	var quit_btn: Button = Button.new()
	quit_btn.text = "QUIT GAME"
	quit_btn.custom_minimum_size = Vector2(320.0, 40.0)
	_style_button(quit_btn, false, false)
	quit_btn.pressed.connect(_quit_game)
	left_wrap.add_child(quit_btn)

	# Full 7-Chapter Story + Tour Selector Popover
	arc_panel = PanelContainer.new()
	arc_panel.position = Vector2(452.0, 148.0)
	arc_panel.custom_minimum_size = Vector2(356.0, 0.0)
	arc_panel.visible = false
	arc_panel.add_theme_stylebox_override("panel", _make_panel_style(Color(0.05, 0.07, 0.12, 0.94), Color(0.86, 0.68, 0.30, 0.94), 2, 8, 16.0, 14.0))
	layer.add_child(arc_panel)

	var arc_box: VBoxContainer = VBoxContainer.new()
	arc_box.add_theme_constant_override("separation", 6)
	arc_panel.add_child(arc_box)

	var arc_title: Label = Label.new()
	arc_title.text = "STORY CHAPTERS  &  FREE TOURS"
	arc_title.add_theme_font_size_override("font_size", 13)
	arc_title.add_theme_color_override("font_color", Color(0.95, 0.78, 0.38, 1.0))
	arc_box.add_child(arc_title)

	var chapters_var: Variant = GameState.get("story_chapters")
	if chapters_var is Array:
		var chapters: Array = chapters_var
		for i: int in range(chapters.size()):
			var entry_var: Variant = chapters[i]
			if entry_var is Dictionary:
				var ch: Dictionary = entry_var
				var b: Button = Button.new()
				b.text = "Ch. %d  —  %s" % [i + 1, str(ch.get("title", "Battle"))]
				b.custom_minimum_size = Vector2(320.0, 34.0)
				_style_button(b, false, true)
				b.pressed.connect(_on_select_chapter.bind(i))
				arc_box.add_child(b)

	var tour_btn: Button = Button.new()
	tour_btn.text = "Free Tour  —  Royal Capital"
	tour_btn.custom_minimum_size = Vector2(320.0, 34.0)
	_style_button(tour_btn, false, true)
	tour_btn.pressed.connect(_start_free_arena.bind("magna", "royal_capital"))
	arc_box.add_child(tour_btn)

	# Bottom-Left Live Backdrop Switcher
	var loc_row: HBoxContainer = HBoxContainer.new()
	loc_row.anchor_top = 1.0
	loc_row.anchor_bottom = 1.0
	loc_row.offset_left = 56.0
	loc_row.offset_top = -62.0
	loc_row.offset_bottom = -20.0
	loc_row.add_theme_constant_override("separation", 8)
	layer.add_child(loc_row)

	var prev_loc: Button = Button.new()
	prev_loc.text = "<"
	prev_loc.custom_minimum_size = Vector2(36.0, 34.0)
	_style_button(prev_loc, false, true)
	prev_loc.pressed.connect(_cycle_backdrop.bind(-1))
	loc_row.add_child(prev_loc)

	var loc_card: PanelContainer = PanelContainer.new()
	loc_card.add_theme_stylebox_override("panel", _make_panel_style(Color(0.05, 0.07, 0.11, 0.80), Color(0.80, 0.64, 0.30, 0.65), 1, 5, 14.0, 6.0))
	loc_row.add_child(loc_card)

	location_label = Label.new()
	location_label.text = "HAGE VILLAGE"
	location_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	location_label.add_theme_font_size_override("font_size", 12)
	location_label.add_theme_color_override("font_color", Color(0.96, 0.90, 0.74, 0.96))
	loc_card.add_child(location_label)

	var next_loc: Button = Button.new()
	next_loc.text = ">"
	next_loc.custom_minimum_size = Vector2(36.0, 34.0)
	_style_button(next_loc, false, true)
	next_loc.pressed.connect(_cycle_backdrop.bind(1))
	loc_row.add_child(next_loc)

	# Bottom-Right Sleek Controls Strip
	var ctrl_panel: PanelContainer = PanelContainer.new()
	ctrl_panel.anchor_left = 1.0
	ctrl_panel.anchor_right = 1.0
	ctrl_panel.anchor_top = 1.0
	ctrl_panel.anchor_bottom = 1.0
	ctrl_panel.offset_left = -500.0
	ctrl_panel.offset_right = -24.0
	ctrl_panel.offset_top = -56.0
	ctrl_panel.offset_bottom = -20.0
	ctrl_panel.add_theme_stylebox_override("panel", _make_panel_style(Color(0.05, 0.07, 0.11, 0.78), Color(0.78, 0.62, 0.30, 0.58), 1, 5, 14.0, 6.0))
	layer.add_child(ctrl_panel)

	var ctrl_lbl: Label = Label.new()
	ctrl_lbl.text = "WASD Move  |  LMB Slash  |  F/RMB Parry  |  Space Dodge  |  Q Wave  |  R Thrust  |  V Sword"
	ctrl_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	ctrl_lbl.add_theme_font_size_override("font_size", 11)
	ctrl_lbl.add_theme_color_override("font_color", Color(0.90, 0.86, 0.78, 0.94))
	ctrl_panel.add_child(ctrl_lbl)

func _cycle_backdrop(dir: int) -> void:
	backdrop_index = posmod(backdrop_index + dir, backdrop_list.size())
	_load_backdrop(backdrop_list[backdrop_index])

func _toggle_arc_panel() -> void:
	if arc_panel != null:
		arc_panel.visible = not arc_panel.visible

func _on_new_game() -> void:
	GameState.call("start_new_game")
	get_tree().change_scene_to_file("res://scenes/main.tscn")

func _on_continue() -> void:
	GameState.call("continue_story")
	get_tree().change_scene_to_file("res://scenes/main.tscn")

func _on_select_chapter(idx: int) -> void:
	GameState.call("select_chapter", idx)
	get_tree().change_scene_to_file("res://scenes/main.tscn")

func _start_free_arena(boss_id: String, arena_id: String) -> void:
	GameState.set("story_mode", false)
	GameState.set("pending_boss_id", boss_id)
	GameState.set("pending_arena_id", arena_id)
	get_tree().change_scene_to_file("res://scenes/main.tscn")

func _open_gallery() -> void:
	get_tree().change_scene_to_file("res://scenes/asset_showcase.tscn")

func _quit_game() -> void:
	get_tree().quit()

func _process(delta: float) -> void:
	if hero_rig != null:
		hero_rig.call("update_pose", "idle", delta, orbit_angle, 0, 0.0)
	orbit_angle += delta * 0.11
	var radius: float = 9.4
	cam.global_position = Vector3(
		sin(orbit_angle) * radius - 1.2,
		2.85 + sin(orbit_angle * 0.7) * 0.22,
		cos(orbit_angle) * radius + 2.4
	)
	cam.look_at(Vector3(-0.9, 1.35, -1.8), Vector3.UP)
