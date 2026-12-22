extends CanvasLayer

## Anime-styled Black Clover HUD for Godot 4.8:
## - Custom vector 5-leaf clover crest & dark-obsidian/gold frames
## - Trailing white-gold damage ghost bars on both Asta & Boss HP
## - Live Combo Hit Streak badge & Boss Phase pips (I / II / III)
## - Top-center Chapter / Arc objective ribbon
## - Bottom-center combat skill hotbar with real keycaps & live cooldown fills
## - Screen-edge damage/parry flash vignette
## - Victory overlay (Next Chapter / Rematch / Main Menu) after boss collapses
## - Full ESC/P Pause Menu with Restart From Beginning & Chapter/Arena selector

const CloverEmblemScript = preload("res://scripts/clover_emblem.gd")

signal switch_requested(boss_id: String, arena_id: String)
signal gallery_requested()
signal main_menu_requested()
signal next_chapter_requested()
signal rematch_requested()
signal new_game_requested()

var flash_rect: ColorRect = null
var flash_alpha: float = 0.0
var flash_color: Color = Color(1.0, 0.2, 0.3, 1.0)

var asta_trail_bar: ProgressBar = null
var asta_bar: ProgressBar = null
var surge_bar: ProgressBar = null
var guard_bar: ProgressBar = null
var sprint_bar: ProgressBar = null
var sword_label: Label = null
var combo_panel: PanelContainer = null
var combo_label: Label = null

var chapter_label: Label = null

var boss_trail_bar: ProgressBar = null
var boss_bar: ProgressBar = null
var boss_name_label: Label = null
var boss_sub_label: Label = null
var phase_pips: Array[ColorRect] = []

var wave_cd_fill: ColorRect = null
var wave_cd_label: Label = null
var dash_cd_fill: ColorRect = null
var dash_cd_label: Label = null
var block_tile_panel: PanelContainer = null
var sword_tile_label: Label = null

var shout_left: PanelContainer = null
var shout_left_caster: Label = null
var shout_left_spell: Label = null
var shout_right: PanelContainer = null
var shout_right_caster: Label = null
var shout_right_spell: Label = null

var banner_panel: PanelContainer = null
var banner_label: Label = null
var dialogue_wrap: VBoxContainer = null
var dialogue_speaker: Label = null
var dialogue_label: Label = null

var victory_overlay: ColorRect = null
var victory_sub_label: Label = null
var victory_next_btn: Button = null

var pause_overlay: ColorRect = null
var pause_open: bool = false

var shout_left_timer: float = 0.0
var shout_right_timer: float = 0.0
var banner_timer: float = 0.0
var dialogue_timer: float = 0.0
var asta_trail_val: float = 100.0
var boss_trail_val: float = 100.0

func _ready() -> void:
	_build_ui()
	GameState.hud_updated.connect(_refresh)
	GameState.spell_shouted.connect(_on_spell_shout)
	GameState.banner_shown.connect(_on_banner)
	GameState.dialogue_requested.connect(_on_dialogue)
	GameState.boss_defeated.connect(_on_boss_defeated)
	GameState.screen_flash.connect(_on_screen_flash)
	_refresh()

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey:
		var ke: InputEventKey = event
		if ke.pressed and not ke.echo:
			if ke.keycode == KEY_ESCAPE or ke.keycode == KEY_P:
				if victory_overlay != null and victory_overlay.visible:
					return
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

func _style_bar(bar: ProgressBar, fill_col: Color, bg_col: Color, radius: int = 3, with_border: bool = true) -> void:
	var bg: StyleBoxFlat = StyleBoxFlat.new()
	bg.bg_color = bg_col
	if with_border:
		bg.border_color = Color(0.84, 0.66, 0.28, 0.58)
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
	var n_br: Color = Color(0.76, 0.60, 0.30, 0.78)
	var n_bw: int = 1
	var h_bg: Color = Color(0.16, 0.20, 0.28, 0.96)
	if accent:
		n_bg = Color(0.56, 0.09, 0.17, 0.94)
		n_br = Color(0.95, 0.76, 0.36, 0.98)
		n_bw = 2
		h_bg = Color(0.75, 0.14, 0.24, 0.98)
	var normal: StyleBoxFlat = _make_box(n_bg, n_br, n_bw, n_bw, n_bw, n_bw, 5, 14.0, 8.0)
	var hover: StyleBoxFlat = _make_box(h_bg, Color(1.0, 0.86, 0.48, 1.0), 2, 2, 2, 2, 5, 14.0, 8.0)
	btn.add_theme_stylebox_override("normal", normal)
	btn.add_theme_stylebox_override("hover", hover)
	btn.add_theme_stylebox_override("pressed", hover)
	btn.add_theme_stylebox_override("focus", hover)
	btn.add_theme_color_override("font_color", Color(0.98, 0.95, 0.86, 1.0))
	btn.add_theme_font_size_override("font_size", 13)

func _make_skill_tile(key_text: String, name_text: String, border_col: Color) -> Dictionary:
	var panel: PanelContainer = PanelContainer.new()
	panel.custom_minimum_size = Vector2(72.0, 56.0)
	panel.add_theme_stylebox_override("panel", _make_box(Color(0.05, 0.07, 0.12, 0.88), border_col, 1, 1, 2, 1, 6, 4.0, 4.0))

	var root_ctrl: Control = Control.new()
	root_ctrl.custom_minimum_size = Vector2(62.0, 46.0)
	panel.add_child(root_ctrl)

	var cd_fill: ColorRect = ColorRect.new()
	cd_fill.anchor_right = 1.0
	cd_fill.anchor_bottom = 1.0
	cd_fill.color = Color(0.02, 0.03, 0.05, 0.72)
	cd_fill.visible = false
	root_ctrl.add_child(cd_fill)

	var vbox: VBoxContainer = VBoxContainer.new()
	vbox.anchor_right = 1.0
	vbox.anchor_bottom = 1.0
	vbox.alignment = BoxContainer.ALIGNMENT_CENTER
	vbox.add_theme_constant_override("separation", 2)
	root_ctrl.add_child(vbox)

	var k_lbl: Label = Label.new()
	k_lbl.text = key_text
	k_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	k_lbl.add_theme_font_size_override("font_size", 10)
	k_lbl.add_theme_color_override("font_color", Color(0.95, 0.78, 0.36, 1.0))
	vbox.add_child(k_lbl)

	var n_lbl: Label = Label.new()
	n_lbl.text = name_text
	n_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	n_lbl.add_theme_font_size_override("font_size", 10)
	n_lbl.add_theme_color_override("font_color", Color(0.96, 0.94, 0.88, 1.0))
	vbox.add_child(n_lbl)

	var cd_lbl: Label = Label.new()
	cd_lbl.anchor_right = 1.0
	cd_lbl.anchor_bottom = 1.0
	cd_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	cd_lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	cd_lbl.add_theme_font_size_override("font_size", 14)
	cd_lbl.add_theme_color_override("font_color", Color(1.0, 0.96, 0.88, 1.0))
	cd_lbl.visible = false
	root_ctrl.add_child(cd_lbl)

	return {"panel": panel, "cd_fill": cd_fill, "cd_label": cd_lbl, "name_label": n_lbl}

func _build_ui() -> void:
	# ========== FULLSCREEN FLASH VIGNETTE (Damage / Parry / Surge) ==========
	flash_rect = ColorRect.new()
	flash_rect.anchor_right = 1.0
	flash_rect.anchor_bottom = 1.0
	flash_rect.color = Color(1.0, 0.2, 0.3, 0.0)
	flash_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(flash_rect)

	# ========== TOP-LEFT: ASTA PORTRAIT + VITALS ==========
	var left_card: PanelContainer = PanelContainer.new()
	left_card.position = Vector2(18.0, 14.0)
	left_card.custom_minimum_size = Vector2(336.0, 0.0)
	left_card.add_theme_stylebox_override("panel", _make_box(Color(0.05, 0.07, 0.12, 0.86), Color(0.88, 0.70, 0.32, 0.94), 4, 1, 1, 1, 7, 12.0, 9.0))
	add_child(left_card)

	var left_row: HBoxContainer = HBoxContainer.new()
	left_row.add_theme_constant_override("separation", 10)
	left_card.add_child(left_row)

	var crest: Control = CloverEmblemScript.new()
	crest.custom_minimum_size = Vector2(46.0, 46.0)
	crest.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	left_row.add_child(crest)

	var left_col: VBoxContainer = VBoxContainer.new()
	left_col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	left_col.add_theme_constant_override("separation", 4)
	left_row.add_child(left_col)

	var left_hdr: HBoxContainer = HBoxContainer.new()
	left_col.add_child(left_hdr)

	var a_title: Label = Label.new()
	a_title.text = "ASTA"
	a_title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	a_title.add_theme_font_size_override("font_size", 16)
	a_title.add_theme_color_override("font_color", Color(0.99, 0.96, 0.88, 1.0))
	left_hdr.add_child(a_title)

	sword_label = Label.new()
	sword_label.text = "DEMON-SLAYER"
	sword_label.add_theme_font_size_override("font_size", 10)
	sword_label.add_theme_color_override("font_color", Color(1.0, 0.38, 0.48, 1.0))
	left_hdr.add_child(sword_label)

	var hp_holder: Control = Control.new()
	hp_holder.custom_minimum_size = Vector2(248.0, 14.0)
	left_col.add_child(hp_holder)

	asta_trail_bar = ProgressBar.new()
	asta_trail_bar.anchor_right = 1.0
	asta_trail_bar.anchor_bottom = 1.0
	asta_trail_bar.max_value = 100.0
	asta_trail_bar.value = 100.0
	_style_bar(asta_trail_bar, Color(0.98, 0.84, 0.44, 0.88), Color(0.08, 0.11, 0.15, 0.95), 3, true)
	hp_holder.add_child(asta_trail_bar)

	asta_bar = ProgressBar.new()
	asta_bar.anchor_right = 1.0
	asta_bar.anchor_bottom = 1.0
	asta_bar.max_value = 100.0
	asta_bar.value = 100.0
	_style_bar(asta_bar, Color(0.18, 0.82, 0.46, 1.0), Color(0.0, 0.0, 0.0, 0.0), 3, false)
	hp_holder.add_child(asta_bar)

	surge_bar = ProgressBar.new()
	surge_bar.max_value = 100.0
	surge_bar.custom_minimum_size = Vector2(248.0, 8.0)
	_style_bar(surge_bar, Color(1.0, 0.20, 0.36, 1.0), Color(0.12, 0.08, 0.12, 0.95), 2, true)
	left_col.add_child(surge_bar)

	var stam_row: HBoxContainer = HBoxContainer.new()
	stam_row.add_theme_constant_override("separation", 6)
	left_col.add_child(stam_row)

	guard_bar = ProgressBar.new()
	guard_bar.max_value = 100.0
	guard_bar.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	guard_bar.custom_minimum_size = Vector2(118.0, 5.0)
	_style_bar(guard_bar, Color(0.32, 0.82, 0.96, 1.0), Color(0.08, 0.11, 0.15, 0.92), 2, false)
	stam_row.add_child(guard_bar)

	sprint_bar = ProgressBar.new()
	sprint_bar.max_value = 100.0
	sprint_bar.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sprint_bar.custom_minimum_size = Vector2(118.0, 5.0)
	_style_bar(sprint_bar, Color(0.96, 0.70, 0.32, 1.0), Color(0.08, 0.11, 0.15, 0.92), 2, false)
	stam_row.add_child(sprint_bar)

	# Hit Streak Badge
	combo_panel = PanelContainer.new()
	combo_panel.position = Vector2(18.0, 102.0)
	combo_panel.visible = false
	combo_panel.add_theme_stylebox_override("panel", _make_box(Color(0.56, 0.08, 0.17, 0.90), Color(1.0, 0.82, 0.38, 0.96), 2, 2, 1, 1, 4, 10.0, 3.0))
	add_child(combo_panel)
	combo_label = Label.new()
	combo_label.add_theme_font_size_override("font_size", 13)
	combo_label.add_theme_color_override("font_color", Color(1.0, 0.94, 0.72, 1.0))
	combo_panel.add_child(combo_label)

	# Player Spell Shout
	shout_left = PanelContainer.new()
	shout_left.position = Vector2(18.0, 134.0)
	shout_left.visible = false
	shout_left.add_theme_stylebox_override("panel", _make_box(Color(0.05, 0.07, 0.11, 0.90), Color(1.0, 0.24, 0.38, 0.96), 4, 1, 1, 1, 4, 12.0, 6.0))
	add_child(shout_left)
	var sl_col: VBoxContainer = VBoxContainer.new()
	sl_col.add_theme_constant_override("separation", 1)
	shout_left.add_child(sl_col)
	shout_left_caster = Label.new()
	shout_left_caster.add_theme_font_size_override("font_size", 10)
	sl_col.add_child(shout_left_caster)
	shout_left_spell = Label.new()
	shout_left_spell.add_theme_font_size_override("font_size", 13)
	shout_left_spell.add_theme_color_override("font_color", Color(0.98, 0.96, 0.92, 1.0))
	sl_col.add_child(shout_left_spell)

	# ========== TOP-CENTER: CHAPTER OBJECTIVE RIBBON ==========
	var ch_panel: PanelContainer = PanelContainer.new()
	ch_panel.anchor_left = 0.5
	ch_panel.anchor_right = 0.5
	ch_panel.offset_left = -128.0
	ch_panel.offset_right = 128.0
	ch_panel.offset_top = 14.0
	ch_panel.add_theme_stylebox_override("panel", _make_box(Color(0.05, 0.07, 0.12, 0.80), Color(0.84, 0.66, 0.30, 0.72), 1, 1, 2, 1, 5, 14.0, 5.0))
	add_child(ch_panel)

	chapter_label = Label.new()
	chapter_label.text = "CH. 1  •  HAGE VILLAGE"
	chapter_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	chapter_label.add_theme_font_size_override("font_size", 11)
	chapter_label.add_theme_color_override("font_color", Color(0.95, 0.80, 0.42, 0.98))
	ch_panel.add_child(chapter_label)

	# Action Banner right below Chapter Ribbon
	banner_panel = PanelContainer.new()
	banner_panel.anchor_left = 0.5
	banner_panel.anchor_right = 0.5
	banner_panel.offset_left = -190.0
	banner_panel.offset_right = 190.0
	banner_panel.offset_top = 48.0
	banner_panel.visible = false
	banner_panel.add_theme_stylebox_override("panel", _make_box(Color(0.06, 0.07, 0.12, 0.92), Color(0.98, 0.80, 0.36, 0.98), 2, 2, 1, 1, 4, 16.0, 6.0))
	add_child(banner_panel)

	banner_label = Label.new()
	banner_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	banner_label.add_theme_font_size_override("font_size", 14)
	banner_label.add_theme_color_override("font_color", Color(1.0, 0.90, 0.52, 1.0))
	banner_panel.add_child(banner_label)

	# ========== TOP-RIGHT: BOSS VITALS + PHASE PIPS + ESC ==========
	var right_card: PanelContainer = PanelContainer.new()
	right_card.anchor_left = 1.0
	right_card.anchor_right = 1.0
	right_card.offset_left = -336.0
	right_card.offset_right = -18.0
	right_card.offset_top = 14.0
	right_card.add_theme_stylebox_override("panel", _make_box(Color(0.05, 0.07, 0.12, 0.86), Color(0.88, 0.70, 0.32, 0.94), 1, 4, 1, 1, 7, 14.0, 9.0))
	add_child(right_card)

	var right_col: VBoxContainer = VBoxContainer.new()
	right_col.add_theme_constant_override("separation", 4)
	right_card.add_child(right_col)

	var right_hdr: HBoxContainer = HBoxContainer.new()
	right_hdr.add_theme_constant_override("separation", 8)
	right_col.add_child(right_hdr)

	var menu_btn: Button = Button.new()
	menu_btn.text = "ESC"
	menu_btn.custom_minimum_size = Vector2(54.0, 22.0)
	_style_menu_button(menu_btn, false)
	menu_btn.add_theme_font_size_override("font_size", 10)
	menu_btn.pressed.connect(_on_toggle_pause)
	right_hdr.add_child(menu_btn)

	boss_name_label = Label.new()
	boss_name_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	boss_name_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	boss_name_label.add_theme_font_size_override("font_size", 16)
	boss_name_label.add_theme_color_override("font_color", Color(0.99, 0.96, 0.88, 1.0))
	right_hdr.add_child(boss_name_label)

	var sub_row: HBoxContainer = HBoxContainer.new()
	sub_row.add_theme_constant_override("separation", 6)
	right_col.add_child(sub_row)

	var pips_row: HBoxContainer = HBoxContainer.new()
	pips_row.add_theme_constant_override("separation", 4)
	sub_row.add_child(pips_row)
	phase_pips.clear()
	for p_i: int in range(3):
		var pip: ColorRect = ColorRect.new()
		pip.custom_minimum_size = Vector2(14.0, 6.0)
		pip.color = Color(0.96, 0.78, 0.34, 1.0) if p_i == 0 else Color(0.22, 0.24, 0.32, 0.8)
		pips_row.add_child(pip)
		phase_pips.append(pip)

	boss_sub_label = Label.new()
	boss_sub_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	boss_sub_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	boss_sub_label.add_theme_font_size_override("font_size", 11)
	boss_sub_label.add_theme_color_override("font_color", Color(0.62, 0.86, 1.0, 0.96))
	sub_row.add_child(boss_sub_label)

	var bhp_holder: Control = Control.new()
	bhp_holder.custom_minimum_size = Vector2(284.0, 14.0)
	right_col.add_child(bhp_holder)

	boss_trail_bar = ProgressBar.new()
	boss_trail_bar.anchor_right = 1.0
	boss_trail_bar.anchor_bottom = 1.0
	boss_trail_bar.max_value = 100.0
	boss_trail_bar.value = 100.0
	_style_bar(boss_trail_bar, Color(0.98, 0.76, 0.38, 0.88), Color(0.11, 0.08, 0.12, 0.95), 3, true)
	bhp_holder.add_child(boss_trail_bar)

	boss_bar = ProgressBar.new()
	boss_bar.anchor_right = 1.0
	boss_bar.anchor_bottom = 1.0
	boss_bar.max_value = 100.0
	boss_bar.value = 100.0
	_style_bar(boss_bar, Color(0.88, 0.16, 0.34, 1.0), Color(0.0, 0.0, 0.0, 0.0), 3, false)
	bhp_holder.add_child(boss_bar)

	# Boss Spell Shout
	shout_right = PanelContainer.new()
	shout_right.anchor_left = 1.0
	shout_right.anchor_right = 1.0
	shout_right.offset_left = -336.0
	shout_right.offset_right = -18.0
	shout_right.offset_top = 104.0
	shout_right.visible = false
	shout_right.add_theme_stylebox_override("panel", _make_box(Color(0.05, 0.07, 0.11, 0.90), Color(0.50, 0.86, 1.0, 0.95), 1, 4, 1, 1, 4, 12.0, 6.0))
	add_child(shout_right)
	var sr_col: VBoxContainer = VBoxContainer.new()
	sr_col.add_theme_constant_override("separation", 1)
	shout_right.add_child(sr_col)
	shout_right_caster = Label.new()
	shout_right_caster.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	shout_right_caster.add_theme_font_size_override("font_size", 10)
	sr_col.add_child(shout_right_caster)
	shout_right_spell = Label.new()
	shout_right_spell.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	shout_right_spell.add_theme_font_size_override("font_size", 13)
	shout_right_spell.add_theme_color_override("font_color", Color(0.98, 0.96, 0.92, 1.0))
	sr_col.add_child(shout_right_spell)

	# ========== BOTTOM-CENTER: COMBAT SKILL HOTBAR ==========
	var hotbar: HBoxContainer = HBoxContainer.new()
	hotbar.anchor_left = 0.5
	hotbar.anchor_right = 0.5
	hotbar.anchor_top = 1.0
	hotbar.anchor_bottom = 1.0
	hotbar.offset_left = -236.0
	hotbar.offset_right = 236.0
	hotbar.offset_top = -74.0
	hotbar.offset_bottom = -16.0
	hotbar.alignment = BoxContainer.ALIGNMENT_CENTER
	hotbar.add_theme_constant_override("separation", 8)
	add_child(hotbar)

	var t_slash: Dictionary = _make_skill_tile("LMB", "SLASH", Color(0.95, 0.34, 0.44, 0.88))
	hotbar.add_child(t_slash["panel"])

	var t_block: Dictionary = _make_skill_tile("F / RMB", "PARRY", Color(0.32, 0.82, 0.96, 0.88))
	block_tile_panel = t_block["panel"]
	hotbar.add_child(block_tile_panel)

	var t_dodge: Dictionary = _make_skill_tile("SPACE", "DODGE", Color(0.95, 0.72, 0.34, 0.85))
	hotbar.add_child(t_dodge["panel"])

	var t_wave: Dictionary = _make_skill_tile("Q", "WAVE", Color(1.0, 0.24, 0.40, 0.95))
	wave_cd_fill = t_wave["cd_fill"]
	wave_cd_label = t_wave["cd_label"]
	hotbar.add_child(t_wave["panel"])

	var t_dash: Dictionary = _make_skill_tile("R", "THRUST", Color(1.0, 0.52, 0.26, 0.92))
	dash_cd_fill = t_dash["cd_fill"]
	dash_cd_label = t_dash["cd_label"]
	hotbar.add_child(t_dash["panel"])

	var t_sword: Dictionary = _make_skill_tile("V", "SLAYER", Color(0.86, 0.68, 0.32, 0.90))
	sword_tile_label = t_sword["name_label"]
	hotbar.add_child(t_sword["panel"])

	# ========== ANIME DIALOGUE BOX (Sits cleanly above the hotbar) ==========
	dialogue_wrap = VBoxContainer.new()
	dialogue_wrap.anchor_left = 0.5
	dialogue_wrap.anchor_right = 0.5
	dialogue_wrap.anchor_top = 1.0
	dialogue_wrap.anchor_bottom = 1.0
	dialogue_wrap.offset_left = -356.0
	dialogue_wrap.offset_right = 356.0
	dialogue_wrap.offset_top = -184.0
	dialogue_wrap.offset_bottom = -86.0
	dialogue_wrap.visible = false
	dialogue_wrap.add_theme_constant_override("separation", 0)
	add_child(dialogue_wrap)

	var speaker_pill: PanelContainer = PanelContainer.new()
	speaker_pill.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	speaker_pill.add_theme_stylebox_override("panel", _make_box(Color(0.80, 0.62, 0.24, 0.98), Color(1.0, 0.88, 0.54, 1.0), 1, 1, 1, 0, 4, 14.0, 3.0))
	dialogue_wrap.add_child(speaker_pill)

	dialogue_speaker = Label.new()
	dialogue_speaker.add_theme_font_size_override("font_size", 11)
	dialogue_speaker.add_theme_color_override("font_color", Color(0.06, 0.06, 0.08, 1.0))
	speaker_pill.add_child(dialogue_speaker)

	var dlg_box: PanelContainer = PanelContainer.new()
	dlg_box.add_theme_stylebox_override("panel", _make_box(Color(0.05, 0.07, 0.12, 0.92), Color(0.88, 0.70, 0.30, 0.94), 2, 2, 2, 2, 6, 18.0, 11.0))
	dialogue_wrap.add_child(dlg_box)

	dialogue_label = Label.new()
	dialogue_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	dialogue_label.add_theme_font_size_override("font_size", 14)
	dialogue_label.add_theme_color_override("font_color", Color(0.97, 0.95, 0.89, 1.0))
	dlg_box.add_child(dialogue_label)

	# ========== VICTORY OVERLAY (Shows after boss collapses!) ==========
	victory_overlay = ColorRect.new()
	victory_overlay.anchor_right = 1.0
	victory_overlay.anchor_bottom = 1.0
	victory_overlay.color = Color(0.02, 0.03, 0.06, 0.62)
	victory_overlay.visible = false
	add_child(victory_overlay)

	var vcenter: CenterContainer = CenterContainer.new()
	vcenter.anchor_right = 1.0
	vcenter.anchor_bottom = 1.0
	victory_overlay.add_child(vcenter)

	var vcard: PanelContainer = PanelContainer.new()
	vcard.custom_minimum_size = Vector2(390.0, 0.0)
	vcard.add_theme_stylebox_override("panel", _make_box(Color(0.05, 0.07, 0.12, 0.96), Color(0.94, 0.76, 0.36, 0.98), 2, 2, 3, 2, 10, 28.0, 24.0))
	vcenter.add_child(vcard)

	var vcol: VBoxContainer = VBoxContainer.new()
	vcol.add_theme_constant_override("separation", 10)
	vcard.add_child(vcol)

	var vcrest: Control = CloverEmblemScript.new()
	vcrest.custom_minimum_size = Vector2(56.0, 56.0)
	vcrest.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	vcol.add_child(vcrest)

	var vtitle: Label = Label.new()
	vtitle.text = "VICTORY!"
	vtitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	vtitle.add_theme_font_size_override("font_size", 28)
	vtitle.add_theme_color_override("font_color", Color(1.0, 0.88, 0.44, 1.0))
	vcol.add_child(vtitle)

	victory_sub_label = Label.new()
	victory_sub_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	victory_sub_label.add_theme_font_size_override("font_size", 14)
	victory_sub_label.add_theme_color_override("font_color", Color(0.94, 0.92, 0.86, 1.0))
	vcol.add_child(victory_sub_label)

	victory_next_btn = Button.new()
	victory_next_btn.text = "NEXT CHAPTER"
	_style_menu_button(victory_next_btn, true)
	victory_next_btn.pressed.connect(_on_next_chapter_pressed)
	vcol.add_child(victory_next_btn)

	var vrow: HBoxContainer = HBoxContainer.new()
	vrow.add_theme_constant_override("separation", 8)
	vcol.add_child(vrow)

	var rematch_btn: Button = Button.new()
	rematch_btn.text = "REMATCH"
	rematch_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_style_menu_button(rematch_btn, false)
	rematch_btn.pressed.connect(_on_rematch_pressed)
	vrow.add_child(rematch_btn)

	var vmenu_btn: Button = Button.new()
	vmenu_btn.text = "MAIN MENU"
	vmenu_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_style_menu_button(vmenu_btn, false)
	vmenu_btn.pressed.connect(_on_main_menu_pressed)
	vrow.add_child(vmenu_btn)

	# ========== PAUSE / CHAPTER-SWITCH OVERLAY (ESC or P) ==========
	pause_overlay = ColorRect.new()
	pause_overlay.anchor_right = 1.0
	pause_overlay.anchor_bottom = 1.0
	pause_overlay.color = Color(0.02, 0.03, 0.06, 0.72)
	pause_overlay.visible = false
	add_child(pause_overlay)

	var center: CenterContainer = CenterContainer.new()
	center.anchor_right = 1.0
	center.anchor_bottom = 1.0
	pause_overlay.add_child(center)

	var pcard: PanelContainer = PanelContainer.new()
	pcard.custom_minimum_size = Vector2(460.0, 0.0)
	pcard.add_theme_stylebox_override("panel", _make_box(Color(0.05, 0.07, 0.12, 0.96), Color(0.90, 0.72, 0.34, 0.98), 2, 2, 2, 2, 8, 26.0, 22.0))
	center.add_child(pcard)

	var pcol: VBoxContainer = VBoxContainer.new()
	pcol.add_theme_constant_override("separation", 9)
	pcard.add_child(pcol)

	var ptitle: Label = Label.new()
	ptitle.text = "PAUSED"
	ptitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	ptitle.add_theme_font_size_override("font_size", 24)
	ptitle.add_theme_color_override("font_color", Color(0.99, 0.93, 0.78, 1.0))
	pcol.add_child(ptitle)

	var resume_btn: Button = Button.new()
	resume_btn.text = "RESUME"
	_style_menu_button(resume_btn, true)
	resume_btn.pressed.connect(_on_toggle_pause)
	pcol.add_child(resume_btn)

	var restart_btn: Button = Button.new()
	restart_btn.text = "RESTART FROM BEGINNING  (CH. 1)"
	_style_menu_button(restart_btn, false)
	restart_btn.pressed.connect(_on_new_game_pressed)
	pcol.add_child(restart_btn)

	var switch_lbl: Label = Label.new()
	switch_lbl.text = "JUMP TO CHAPTER / ARENA"
	switch_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	switch_lbl.add_theme_font_size_override("font_size", 11)
	switch_lbl.add_theme_color_override("font_color", Color(0.90, 0.74, 0.38, 0.92))
	pcol.add_child(switch_lbl)

	var grid: GridContainer = GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 8)
	grid.add_theme_constant_override("v_separation", 7)
	pcol.add_child(grid)

	var presets: Array = [
		["Ch.1 Revchi / Hage", "revchi", "hage_village", 0],
		["Ch.2 Sekke / Exam", "sekke", "colosseum", 1],
		["Ch.3 Magna / Bulls", "magna", "colosseum", 2],
		["Ch.4 Yami / HQ", "yami", "bulls_exterior", 3],
		["Ch.5 Heath / Saussy", "heath", "saussy_village", 4],
		["Ch.6 Lotus / Dungeon", "lotus", "dungeon", 5],
		["Ch.7 Mars / Vault", "mars", "dungeon", 6],
		["Royal Capital Tour", "magna", "royal_capital", -1],
	]
	for i: int in range(presets.size()):
		var entry_var: Variant = presets[i]
		if entry_var is Array:
			var p: Array = entry_var
			var btn: Button = Button.new()
			btn.text = str(p[0])
			btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			_style_menu_button(btn, false)
			btn.pressed.connect(_on_preset_pressed.bind(str(p[1]), str(p[2]), int(p[3])))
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
	if pause_overlay != null:
		pause_overlay.visible = open
	get_tree().paused = open

func _on_toggle_pause() -> void:
	_set_pause(not pause_open)

func _on_preset_pressed(boss_id: String, arena_id: String, ch_idx: int) -> void:
	_set_pause(false)
	if victory_overlay != null:
		victory_overlay.visible = false
	if ch_idx >= 0:
		GameState.set("story_mode", true)
		GameState.set("chapter_index", ch_idx)
	else:
		GameState.set("story_mode", false)
	switch_requested.emit(boss_id, arena_id)

func _on_new_game_pressed() -> void:
	_set_pause(false)
	if victory_overlay != null:
		victory_overlay.visible = false
	new_game_requested.emit()

func _on_next_chapter_pressed() -> void:
	if victory_overlay != null:
		victory_overlay.visible = false
	next_chapter_requested.emit()

func _on_rematch_pressed() -> void:
	if victory_overlay != null:
		victory_overlay.visible = false
	rematch_requested.emit()

func _on_gallery_pressed() -> void:
	_set_pause(false)
	gallery_requested.emit()

func _on_main_menu_pressed() -> void:
	_set_pause(false)
	main_menu_requested.emit()

func _on_screen_flash(col: Color, strength: float) -> void:
	flash_color = col
	flash_alpha = maxf(flash_alpha, strength)

func _on_boss_defeated(b_name: String, is_story: bool, has_next: bool) -> void:
	if victory_overlay == null:
		return
	victory_sub_label.text = "%s has been defeated!" % b_name.capitalize()
	victory_next_btn.visible = is_story and has_next
	victory_overlay.visible = true

func _process(delta: float) -> void:
	if flash_alpha > 0.0 and flash_rect != null:
		flash_alpha = maxf(0.0, flash_alpha - delta * 1.45)
		flash_rect.color = Color(flash_color.r, flash_color.g, flash_color.b, flash_alpha)

	if pause_open:
		return

	# Smooth trailing damage ghost bars
	asta_trail_val = maxf(GameState.asta_hp, move_toward(asta_trail_val, GameState.asta_hp, 38.0 * delta))
	boss_trail_val = maxf(GameState.boss_hp, move_toward(boss_trail_val, GameState.boss_hp, 42.0 * delta))
	if asta_trail_bar != null:
		asta_trail_bar.value = asta_trail_val
	if boss_trail_bar != null:
		boss_trail_bar.value = boss_trail_val

	guard_bar.value = GameState.guard_stamina
	sprint_bar.value = GameState.sprint_stamina

	# Live cooldowns on Q / R skill hotbar
	var w_cd: float = float(GameState.get("wave_cd"))
	var w_max: float = maxf(0.1, float(GameState.get("wave_max_cd")))
	wave_cd_fill.visible = w_cd > 0.02
	wave_cd_label.visible = w_cd > 0.02
	if w_cd > 0.02:
		wave_cd_fill.anchor_top = 1.0 - clampf(w_cd / w_max, 0.0, 1.0)
		wave_cd_label.text = "%.1f" % w_cd

	var d_cd: float = float(GameState.get("dash_cd"))
	var d_max: float = maxf(0.1, float(GameState.get("dash_max_cd")))
	dash_cd_fill.visible = d_cd > 0.02
	dash_cd_label.visible = d_cd > 0.02
	if d_cd > 0.02:
		dash_cd_fill.anchor_top = 1.0 - clampf(d_cd / d_max, 0.0, 1.0)
		dash_cd_label.text = "%.1f" % d_cd

	var blocking: bool = bool(GameState.get("is_blocking"))
	if block_tile_panel != null:
		var br: Color = Color(0.55, 0.96, 1.0, 1.0) if blocking else Color(0.32, 0.82, 0.96, 0.88)
		var bg: Color = Color(0.10, 0.24, 0.34, 0.94) if blocking else Color(0.05, 0.07, 0.12, 0.88)
		block_tile_panel.add_theme_stylebox_override("panel", _make_box(bg, br, 1, 1, 2, 1, 6, 4.0, 4.0))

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
	if GameState.asta_hp >= asta_trail_val:
		asta_trail_val = GameState.asta_hp
	surge_bar.value = GameState.anti_magic
	guard_bar.value = GameState.guard_stamina
	sprint_bar.value = GameState.sprint_stamina

	var is_dweller: bool = GameState.equipped_sword == "dweller"
	sword_label.text = "DEMON-DWELLER" if is_dweller else "DEMON-SLAYER"
	if sword_tile_label != null:
		sword_tile_label.text = "DWELLER" if is_dweller else "SLAYER"

	boss_bar.value = GameState.boss_hp
	if GameState.boss_hp >= boss_trail_val:
		boss_trail_val = GameState.boss_hp
	boss_name_label.text = GameState.boss_name
	boss_sub_label.text = GameState.boss_title

	for i: int in range(phase_pips.size()):
		phase_pips[i].color = Color(0.96, 0.78, 0.34, 1.0) if i < GameState.boss_phase else Color(0.22, 0.24, 0.32, 0.8)

	var streak: int = GameState.hit_streak
	combo_panel.visible = streak >= 2
	if streak >= 2:
		combo_label.text = "×%d  HIT!" % streak

	var is_story: bool = bool(GameState.get("story_mode"))
	if is_story:
		var ch_var: Variant = GameState.call("get_current_chapter")
		if ch_var is Dictionary:
			var ch: Dictionary = ch_var
			chapter_label.text = str(ch.get("label", "STORY MODE"))
	else:
		chapter_label.text = "FREE BATTLE"

func _on_spell_shout(caster: String, attribute: String, spell_name: String, color: Color, is_player: bool) -> void:
	var header: String = "%s  •  %s" % [caster.to_upper(), attribute.to_upper()]
	if is_player:
		shout_left.add_theme_stylebox_override("panel", _make_box(Color(0.05, 0.07, 0.11, 0.90), color, 4, 1, 1, 1, 4, 12.0, 6.0))
		shout_left_caster.text = header
		shout_left_caster.add_theme_color_override("font_color", color)
		shout_left_spell.text = spell_name
		shout_left.visible = true
		shout_left_timer = 1.7
	else:
		shout_right.add_theme_stylebox_override("panel", _make_box(Color(0.05, 0.07, 0.11, 0.90), color, 1, 4, 1, 1, 4, 12.0, 6.0))
		shout_right_caster.text = header
		shout_right_caster.add_theme_color_override("font_color", color)
		shout_right_spell.text = spell_name
		shout_right.visible = true
		shout_right_timer = 1.7

func _on_banner(text: String) -> void:
	banner_label.text = text
	banner_panel.visible = true
	banner_timer = 1.5

func _on_dialogue(speaker: String, text: String) -> void:
	dialogue_speaker.text = speaker.to_upper()
	dialogue_label.text = text
	dialogue_wrap.visible = true
	dialogue_timer = 4.6
