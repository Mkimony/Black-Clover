extends CanvasLayer

## Redesigned Black Clover-inspired dark obsidian, antique-gold & crimson HUD for Godot 4.8.
## Keeps the center 3D arena completely unobstructed while tucking compact spell shouts
## under each caster's health bar and moving arena switching into a sleek Pause Menu (ESC / P).

signal switch_requested(boss_id: String, arena_id: String)
signal gallery_requested()
signal main_menu_requested()

var asta_bar: ProgressBar
var surge_bar: ProgressBar
var guard_bar: ProgressBar
var sprint_bar: ProgressBar
var sword_label: Label
var boss_bar: ProgressBar
var boss_name_label: Label
var boss_sub_label: Label

var shout_left: PanelContainer
var shout_left_caster: Label
var shout_left_spell: Label
var shout_right: PanelContainer
var shout_right_caster: Label
var shout_right_spell: Label

var banner_panel: PanelContainer
var banner_label: Label
var dialogue_wrap: VBoxContainer
var dialogue_speaker: Label
var dialogue_label: Label
var pause_overlay: ColorRect
var pause_open: bool = false

var shout_left_timer: float = 0.0
var shout_right_timer: float = 0.0
var banner_timer: float = 0.0
var dialogue_timer: float = 0.0

func _ready() -> void:
	_build_ui()
	GameState.hud_updated.connect(_refresh)
	GameState.spell_shouted.connect(_on_spell_shout)
	GameState.banner_shown.connect(_on_banner)
	GameState.dialogue_requested.connect(_on_dialogue)
	_refresh()

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey:
		var ke: InputEventKey = event as InputEventKey
		if ke.pressed and not ke.echo:
			if ke.keycode == KEY_ESCAPE or ke.keycode == KEY_P:
				_set_pause(not pause_open)

func _make_box(bg: Color, border: Color, left_w: int = 1, right_w: int = 1, top_w: int = 1, bottom_w: int = 1, radius: int = 5, pad_x: float = 12.0, pad_y: float = 8.0) -> StyleBoxFlat:
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = bg
	s.border_color = border
	s.border_width_left = left_w
	s.border_width_right = right_w
	s.border_width_top = top_w
	s.border_width_bottom = bottom_w
	s.corner_radius_top_left = radius
	s.corner_radius_top_right = radius
	s.corner_radius_bottom_left = radius
	s.corner_radius_bottom_right = radius
	s.content_margin_left = pad_x
	s.content_margin_right = pad_x
	s.content_margin_top = pad_y
	s.content_margin_bottom = pad_y
	return s

func _style_bar(bar: ProgressBar, fill_col: Color, bg_col: Color, radius: int = 3) -> void:
	var bg: StyleBoxFlat = StyleBoxFlat.new()
	bg.bg_color = bg_col
	bg.border_color = Color(0.75, 0.60, 0.30, 0.45)
	bg.border_width_left = 1
	bg.border_width_right = 1
	bg.border_width_top = 1
	bg.border_width_bottom = 1
	bg.corner_radius_top_left = radius
	bg.corner_radius_top_right = radius
	bg.corner_radius_bottom_left = radius
	bg.corner_radius_bottom_right = radius

	var fill: StyleBoxFlat = StyleBoxFlat.new()
	fill.bg_color = fill_col
	fill.corner_radius_top_left = radius
	fill.corner_radius_top_right = radius
	fill.corner_radius_bottom_left = radius
	fill.corner_radius_bottom_right = radius

	bar.show_percentage = false
	bar.add_theme_stylebox_override("background", bg)
	bar.add_theme_stylebox_override("fill", fill)

func _style_menu_button(btn: Button, accent: bool = false) -> void:
	var n_bg: Color = Color(0.08, 0.10, 0.15, 0.92)
	var n_br: Color = Color(0.72, 0.57, 0.30, 0.72)
	var n_bw: int = 1
	var h_bg: Color = Color(0.16, 0.19, 0.27, 0.96)
	if accent:
		n_bg = Color(0.55, 0.09, 0.17, 0.94)
		n_br = Color(0.92, 0.74, 0.36, 0.95)
		n_bw = 2
		h_bg = Color(0.72, 0.14, 0.24, 0.98)
	var normal: StyleBoxFlat = _make_box(n_bg, n_br, n_bw, n_bw, n_bw, n_bw, 5, 14.0, 8.0)
	var hover: StyleBoxFlat = _make_box(h_bg, Color(1.0, 0.84, 0.45, 1.0), 2, 2, 2, 2, 5, 14.0, 8.0)
	btn.add_theme_stylebox_override("normal", normal)
	btn.add_theme_stylebox_override("hover", hover)
	btn.add_theme_stylebox_override("pressed", hover)
	btn.add_theme_stylebox_override("focus", hover)
	btn.add_theme_color_override("font_color", Color(0.98, 0.94, 0.84, 1.0))
	btn.add_theme_font_size_override("font_size", 13)

func _build_ui() -> void:
	# ========== TOP-LEFT: ASTA VITALS FRAME ==========
	var left_card: PanelContainer = PanelContainer.new()
	left_card.position = Vector2(20.0, 16.0)
	left_card.custom_minimum_size = Vector2(300.0, 0.0)
	left_card.add_theme_stylebox_override("panel", _make_box(
		Color(0.05, 0.07, 0.11, 0.84),
		Color(0.84, 0.66, 0.28, 0.9),
		4, 1, 1, 1, 6, 14.0, 10.0
	))
	add_child(left_card)

	var left_col: VBoxContainer = VBoxContainer.new()
	left_col.add_theme_constant_override("separation", 5)
	left_card.add_child(left_col)

	var left_hdr: HBoxContainer = HBoxContainer.new()
	left_col.add_child(left_hdr)

	var a_title: Label = Label.new()
	a_title.text = "ASTA"
	a_title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	a_title.add_theme_font_size_override("font_size", 17)
	a_title.add_theme_color_override("font_color", Color(0.98, 0.95, 0.88, 1.0))
	left_hdr.add_child(a_title)

	sword_label = Label.new()
	sword_label.text = "DEMON-SLAYER"
	sword_label.add_theme_font_size_override("font_size", 11)
	sword_label.add_theme_color_override("font_color", Color(0.95, 0.34, 0.44, 0.98))
	left_hdr.add_child(sword_label)

	asta_bar = ProgressBar.new()
	asta_bar.max_value = 100.0
	asta_bar.custom_minimum_size = Vector2(268.0, 14.0)
	_style_bar(asta_bar, Color(0.18, 0.8, 0.44, 1.0), Color(0.09, 0.12, 0.16, 0.95), 3)
	left_col.add_child(asta_bar)

	surge_bar = ProgressBar.new()
	surge_bar.max_value = 100.0
	surge_bar.custom_minimum_size = Vector2(268.0, 8.0)
	_style_bar(surge_bar, Color(1.0, 0.2, 0.36, 1.0), Color(0.12, 0.08, 0.12, 0.95), 2)
	left_col.add_child(surge_bar)

	var stam_row: HBoxContainer = HBoxContainer.new()
	stam_row.add_theme_constant_override("separation", 6)
	left_col.add_child(stam_row)

	guard_bar = ProgressBar.new()
	guard_bar.max_value = 100.0
	guard_bar.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	guard_bar.custom_minimum_size = Vector2(128.0, 5.0)
	_style_bar(guard_bar, Color(0.30, 0.79, 0.94, 1.0), Color(0.08, 0.11, 0.15, 0.9), 2)
	stam_row.add_child(guard_bar)

	sprint_bar = ProgressBar.new()
	sprint_bar.max_value = 100.0
	sprint_bar.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sprint_bar.custom_minimum_size = Vector2(128.0, 5.0)
	_style_bar(sprint_bar, Color(0.95, 0.68, 0.32, 1.0), Color(0.08, 0.11, 0.15, 0.9), 2)
	stam_row.add_child(sprint_bar)

	# Compact non-blocking player spell shout (tucked under Asta's card)
	shout_left = PanelContainer.new()
	shout_left.position = Vector2(20.0, 118.0)
	shout_left.visible = false
	shout_left.add_theme_stylebox_override("panel", _make_box(
		Color(0.06, 0.07, 0.11, 0.88),
		Color(1.0, 0.24, 0.38, 0.96),
		4, 1, 1, 1, 4, 12.0, 6.0
	))
	add_child(shout_left)

	var sl_col: VBoxContainer = VBoxContainer.new()
	sl_col.add_theme_constant_override("separation", 1)
	shout_left.add_child(sl_col)
	shout_left_caster = Label.new()
	shout_left_caster.add_theme_font_size_override("font_size", 10)
	shout_left_caster.add_theme_color_override("font_color", Color(1.0, 0.45, 0.54, 1.0))
	sl_col.add_child(shout_left_caster)
	shout_left_spell = Label.new()
	shout_left_spell.add_theme_font_size_override("font_size", 13)
	shout_left_spell.add_theme_color_override("font_color", Color(0.98, 0.96, 0.92, 1.0))
	sl_col.add_child(shout_left_spell)

	# ========== TOP-RIGHT: BOSS VITALS FRAME + MENU BUTTON ==========
	var right_card: PanelContainer = PanelContainer.new()
	right_card.anchor_left = 1.0
	right_card.anchor_right = 1.0
	right_card.offset_left = -320.0
	right_card.offset_right = -20.0
	right_card.offset_top = 16.0
	right_card.add_theme_stylebox_override("panel", _make_box(
		Color(0.05, 0.07, 0.11, 0.84),
		Color(0.84, 0.66, 0.28, 0.9),
		1, 4, 1, 1, 6, 14.0, 10.0
	))
	add_child(right_card)

	var right_col: VBoxContainer = VBoxContainer.new()
	right_col.add_theme_constant_override("separation", 4)
	right_card.add_child(right_col)

	var right_hdr: HBoxContainer = HBoxContainer.new()
	right_col.add_child(right_hdr)

	var menu_btn: Button = Button.new()
	menu_btn.text = "MENU [ESC]"
	menu_btn.custom_minimum_size = Vector2(88.0, 22.0)
	_style_menu_button(menu_btn, false)
	menu_btn.add_theme_font_size_override("font_size", 10)
	menu_btn.pressed.connect(_on_toggle_pause)
	right_hdr.add_child(menu_btn)

	boss_name_label = Label.new()
	boss_name_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	boss_name_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	boss_name_label.add_theme_font_size_override("font_size", 16)
	boss_name_label.add_theme_color_override("font_color", Color(0.98, 0.95, 0.88, 1.0))
	right_hdr.add_child(boss_name_label)

	boss_sub_label = Label.new()
	boss_sub_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	boss_sub_label.add_theme_font_size_override("font_size", 11)
	boss_sub_label.add_theme_color_override("font_color", Color(0.62, 0.84, 0.98, 0.95))
	right_col.add_child(boss_sub_label)

	boss_bar = ProgressBar.new()
	boss_bar.max_value = 100.0
	boss_bar.custom_minimum_size = Vector2(268.0, 14.0)
	_style_bar(boss_bar, Color(0.86, 0.16, 0.31, 1.0), Color(0.11, 0.08, 0.12, 0.95), 3)
	right_col.add_child(boss_bar)

	# Compact non-blocking boss spell shout (tucked under boss card)
	shout_right = PanelContainer.new()
	shout_right.anchor_left = 1.0
	shout_right.anchor_right = 1.0
	shout_right.offset_left = -330.0
	shout_right.offset_right = -20.0
	shout_right.offset_top = 108.0
	shout_right.visible = false
	shout_right.add_theme_stylebox_override("panel", _make_box(
		Color(0.06, 0.07, 0.11, 0.88),
		Color(0.50, 0.86, 1.0, 0.95),
		1, 4, 1, 1, 4, 12.0, 6.0
	))
	add_child(shout_right)

	var sr_col: VBoxContainer = VBoxContainer.new()
	sr_col.add_theme_constant_override("separation", 1)
	shout_right.add_child(sr_col)
	shout_right_caster = Label.new()
	shout_right_caster.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	shout_right_caster.add_theme_font_size_override("font_size", 10)
	shout_right_caster.add_theme_color_override("font_color", Color(0.55, 0.88, 1.0, 1.0))
	sr_col.add_child(shout_right_caster)
	shout_right_spell = Label.new()
	shout_right_spell.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	shout_right_spell.add_theme_font_size_override("font_size", 13)
	shout_right_spell.add_theme_color_override("font_color", Color(0.98, 0.96, 0.92, 1.0))
	sr_col.add_child(shout_right_spell)

	# ========== TOP-CENTER: SUBTLE ACTION BANNER ==========
	banner_panel = PanelContainer.new()
	banner_panel.anchor_left = 0.5
	banner_panel.anchor_right = 0.5
	banner_panel.offset_left = -190.0
	banner_panel.offset_right = 190.0
	banner_panel.offset_top = 20.0
	banner_panel.visible = false
	banner_panel.add_theme_stylebox_override("panel", _make_box(
		Color(0.06, 0.07, 0.11, 0.88),
		Color(0.94, 0.76, 0.34, 0.96),
		2, 2, 1, 1, 4, 16.0, 6.0
	))
	add_child(banner_panel)

	banner_label = Label.new()
	banner_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	banner_label.add_theme_font_size_override("font_size", 14)
	banner_label.add_theme_color_override("font_color", Color(1.0, 0.88, 0.48, 1.0))
	banner_panel.add_child(banner_label)

	# ========== BOTTOM-CENTER: CLEAN ANIME DIALOGUE BOX (only shown during lines) ==========
	dialogue_wrap = VBoxContainer.new()
	dialogue_wrap.anchor_left = 0.5
	dialogue_wrap.anchor_right = 0.5
	dialogue_wrap.anchor_top = 1.0
	dialogue_wrap.anchor_bottom = 1.0
	dialogue_wrap.offset_left = -360.0
	dialogue_wrap.offset_right = 360.0
	dialogue_wrap.offset_top = -124.0
	dialogue_wrap.offset_bottom = -22.0
	dialogue_wrap.visible = false
	dialogue_wrap.add_theme_constant_override("separation", 0)
	add_child(dialogue_wrap)

	var speaker_pill: PanelContainer = PanelContainer.new()
	speaker_pill.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	speaker_pill.add_theme_stylebox_override("panel", _make_box(
		Color(0.76, 0.58, 0.22, 0.96),
		Color(0.98, 0.86, 0.52, 1.0),
		1, 1, 1, 0, 4, 14.0, 3.0
	))
	dialogue_wrap.add_child(speaker_pill)

	dialogue_speaker = Label.new()
	dialogue_speaker.add_theme_font_size_override("font_size", 12)
	dialogue_speaker.add_theme_color_override("font_color", Color(0.06, 0.06, 0.08, 1.0))
	speaker_pill.add_child(dialogue_speaker)

	var dlg_box: PanelContainer = PanelContainer.new()
	dlg_box.add_theme_stylebox_override("panel", _make_box(
		Color(0.05, 0.07, 0.11, 0.90),
		Color(0.84, 0.66, 0.28, 0.92),
		2, 2, 2, 2, 6, 18.0, 12.0
	))
	dialogue_wrap.add_child(dlg_box)

	dialogue_label = Label.new()
	dialogue_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	dialogue_label.add_theme_font_size_override("font_size", 14)
	dialogue_label.add_theme_color_override("font_color", Color(0.96, 0.94, 0.88, 1.0))
	dlg_box.add_child(dialogue_label)

	# ========== PAUSE / QUICK-SWITCH OVERLAY (ESC or P) ==========
	pause_overlay = ColorRect.new()
	pause_overlay.anchor_right = 1.0
	pause_overlay.anchor_bottom = 1.0
	pause_overlay.color = Color(0.02, 0.03, 0.06, 0.68)
	pause_overlay.visible = false
	add_child(pause_overlay)

	var center: CenterContainer = CenterContainer.new()
	center.anchor_right = 1.0
	center.anchor_bottom = 1.0
	pause_overlay.add_child(center)

	var pcard: PanelContainer = PanelContainer.new()
	pcard.custom_minimum_size = Vector2(440.0, 0.0)
	pcard.add_theme_stylebox_override("panel", _make_box(
		Color(0.05, 0.07, 0.11, 0.95),
		Color(0.88, 0.70, 0.32, 0.96),
		2, 2, 2, 2, 8, 26.0, 22.0
	))
	center.add_child(pcard)

	var pcol: VBoxContainer = VBoxContainer.new()
	pcol.add_theme_constant_override("separation", 10)
	pcard.add_child(pcol)

	var ptitle: Label = Label.new()
	ptitle.text = "PAUSED"
	ptitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	ptitle.add_theme_font_size_override("font_size", 24)
	ptitle.add_theme_color_override("font_color", Color(0.98, 0.92, 0.78, 1.0))
	pcol.add_child(ptitle)

	var resume_btn: Button = Button.new()
	resume_btn.text = "RESUME"
	_style_menu_button(resume_btn, true)
	resume_btn.pressed.connect(_on_toggle_pause)
	pcol.add_child(resume_btn)

	var switch_lbl: Label = Label.new()
	switch_lbl.text = "SWITCH BATTLE / ARENA"
	switch_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	switch_lbl.add_theme_font_size_override("font_size", 11)
	switch_lbl.add_theme_color_override("font_color", Color(0.88, 0.72, 0.38, 0.9))
	pcol.add_child(switch_lbl)

	var grid: GridContainer = GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 8)
	grid.add_theme_constant_override("v_separation", 8)
	pcol.add_child(grid)

	var presets: Array = [
		["Heath / Saussy", "heath", "saussy_village"],
		["Magna / Colosseum", "magna", "colosseum"],
		["Sekke / Colosseum", "sekke", "colosseum"],
		["Yami / Bulls", "yami", "bulls_exterior"],
		["Lotus / Dungeon", "lotus", "dungeon"],
		["Mars / Dungeon", "mars", "dungeon"],
		["Hage Tour", "sekke", "hage_village"],
		["Capital Tour", "magna", "royal_capital"],
	]
	for i: int in range(presets.size()):
		if presets[i] is Array:
			var p: Array = presets[i]
			var btn: Button = Button.new()
			btn.text = str(p[0])
			btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			_style_menu_button(btn, false)
			btn.pressed.connect(_on_preset_pressed.bind(str(p[1]), str(p[2])))
			grid.add_child(btn)

	var bottom_row: HBoxContainer = HBoxContainer.new()
	bottom_row.add_theme_constant_override("separation", 8)
	pcol.add_child(bottom_row)

	var gallery_btn: Button = Button.new()
	gallery_btn.text = "44-MODEL GALLERY"
	gallery_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_style_menu_button(gallery_btn, false)
	gallery_btn.pressed.connect(_on_gallery_pressed)
	bottom_row.add_child(gallery_btn)

	var main_btn: Button = Button.new()
	main_btn.text = "MAIN MENU"
	main_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_style_menu_button(main_btn, false)
	main_btn.pressed.connect(_on_main_menu_pressed)
	bottom_row.add_child(main_btn)

func _set_pause(open: bool) -> void:
	pause_open = open
	pause_overlay.visible = open
	get_tree().paused = open

func _on_toggle_pause() -> void:
	_set_pause(not pause_open)

func _on_preset_pressed(boss_id: String, arena_id: String) -> void:
	_set_pause(false)
	switch_requested.emit(boss_id, arena_id)

func _on_gallery_pressed() -> void:
	_set_pause(false)
	gallery_requested.emit()

func _on_main_menu_pressed() -> void:
	_set_pause(false)
	main_menu_requested.emit()

func _process(delta: float) -> void:
	if pause_open:
		return
	guard_bar.value = GameState.guard_stamina
	sprint_bar.value = GameState.sprint_stamina
	if shout_left_timer > 0.0:
		shout_left_timer -= delta
		if shout_left_timer <= 0.0:
			shout_left.visible = false
	if shout_right_timer > 0.0:
		shout_right_timer -= delta
		if shout_right_timer <= 0.0:
			shout_right.visible = false
	if banner_timer > 0.0:
		banner_timer -= delta
		if banner_timer <= 0.0:
			banner_panel.visible = false
	if dialogue_timer > 0.0:
		dialogue_timer -= delta
		if dialogue_timer <= 0.0:
			dialogue_wrap.visible = false

func _refresh() -> void:
	asta_bar.value = GameState.asta_hp
	surge_bar.value = GameState.anti_magic
	guard_bar.value = GameState.guard_stamina
	sprint_bar.value = GameState.sprint_stamina
	sword_label.text = "DEMON-DWELLER" if GameState.equipped_sword == "dweller" else "DEMON-SLAYER"
	boss_bar.value = GameState.boss_hp
	boss_name_label.text = GameState.boss_name
	boss_sub_label.text = GameState.boss_title

func _on_spell_shout(caster: String, attribute: String, spell_name: String, color: Color, is_player: bool) -> void:
	var header: String = "%s  -  %s" % [caster.to_upper(), attribute.to_upper()]
	if is_player:
		shout_left.add_theme_stylebox_override("panel", _make_box(Color(0.06, 0.07, 0.11, 0.88), color, 4, 1, 1, 1, 4, 12.0, 6.0))
		shout_left_caster.text = header
		shout_left_caster.add_theme_color_override("font_color", color)
		shout_left_spell.text = spell_name
		shout_left.visible = true
		shout_left_timer = 1.65
	else:
		shout_right.add_theme_stylebox_override("panel", _make_box(Color(0.06, 0.07, 0.11, 0.88), color, 1, 4, 1, 1, 4, 12.0, 6.0))
		shout_right_caster.text = header
		shout_right_caster.add_theme_color_override("font_color", color)
		shout_right_spell.text = spell_name
		shout_right.visible = true
		shout_right_timer = 1.65

func _on_banner(text: String) -> void:
	banner_label.text = text
	banner_panel.visible = true
	banner_timer = 1.5

func _on_dialogue(speaker: String, text: String) -> void:
	dialogue_speaker.text = speaker.to_upper()
	dialogue_label.text = text
	dialogue_wrap.visible = true
	dialogue_timer = 4.2
