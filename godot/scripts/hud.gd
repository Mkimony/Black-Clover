extends CanvasLayer

## Clean, non-blocking anime HUD for Godot 4.8.
## Keeps the center arena clear by tucking magic shouts beneath the caster's health bar!

signal switch_requested(boss_id: String, arena_id: String)
signal gallery_requested()

var asta_bar: ProgressBar
var boss_bar: ProgressBar
var boss_label: Label
var surge_bar: ProgressBar
var shout_left: PanelContainer
var shout_left_label: Label
var shout_right: PanelContainer
var shout_right_label: Label
var banner_label: Label
var dialogue_panel: PanelContainer
var dialogue_label: Label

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

func _build_ui() -> void:
	var left_box: VBoxContainer = VBoxContainer.new()
	left_box.position = Vector2(20.0, 16.0)
	left_box.custom_minimum_size = Vector2(240.0, 0.0)
	add_child(left_box)

	var a_title: Label = Label.new()
	a_title.text = "ASTA - ANTI-MAGIC"
	left_box.add_child(a_title)

	asta_bar = ProgressBar.new()
	asta_bar.max_value = 100.0
	asta_bar.custom_minimum_size = Vector2(240.0, 18.0)
	left_box.add_child(asta_bar)

	surge_bar = ProgressBar.new()
	surge_bar.max_value = 100.0
	surge_bar.custom_minimum_size = Vector2(200.0, 10.0)
	left_box.add_child(surge_bar)

	shout_left = PanelContainer.new()
	shout_left.position = Vector2(20.0, 88.0)
	shout_left.visible = false
	shout_left_label = Label.new()
	shout_left.add_child(shout_left_label)
	add_child(shout_left)

	var right_box: VBoxContainer = VBoxContainer.new()
	right_box.anchor_left = 1.0
	right_box.anchor_right = 1.0
	right_box.offset_left = -260.0
	right_box.offset_right = -20.0
	right_box.offset_top = 16.0
	add_child(right_box)

	boss_label = Label.new()
	boss_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	right_box.add_child(boss_label)

	boss_bar = ProgressBar.new()
	boss_bar.max_value = 100.0
	boss_bar.custom_minimum_size = Vector2(240.0, 18.0)
	right_box.add_child(boss_bar)

	shout_right = PanelContainer.new()
	shout_right.anchor_left = 1.0
	shout_right.anchor_right = 1.0
	shout_right.offset_left = -310.0
	shout_right.offset_right = -20.0
	shout_right.offset_top = 88.0
	shout_right.visible = false
	shout_right_label = Label.new()
	shout_right.add_child(shout_right_label)
	add_child(shout_right)

	banner_label = Label.new()
	banner_label.anchor_left = 0.5
	banner_label.anchor_right = 0.5
	banner_label.offset_left = -180.0
	banner_label.offset_right = 180.0
	banner_label.offset_top = 24.0
	banner_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	banner_label.visible = false
	add_child(banner_label)

	var bottom: VBoxContainer = VBoxContainer.new()
	bottom.anchor_left = 0.5
	bottom.anchor_right = 0.5
	bottom.anchor_top = 1.0
	bottom.anchor_bottom = 1.0
	bottom.offset_left = -460.0
	bottom.offset_right = 460.0
	bottom.offset_top = -132.0
	bottom.offset_bottom = -14.0
	add_child(bottom)

	dialogue_panel = PanelContainer.new()
	dialogue_panel.visible = false
	dialogue_label = Label.new()
	dialogue_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	dialogue_panel.add_child(dialogue_label)
	bottom.add_child(dialogue_panel)

	var buttons: HBoxContainer = HBoxContainer.new()
	buttons.alignment = BoxContainer.ALIGNMENT_CENTER
	bottom.add_child(buttons)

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
	for entry in presets:
		var p: Array = entry as Array
		var label_text: String = str(p[0])
		var boss_key: String = str(p[1])
		var arena_key: String = str(p[2])
		var btn: Button = Button.new()
		btn.text = label_text
		btn.pressed.connect(_on_preset_pressed.bind(boss_key, arena_key))
		buttons.add_child(btn)

	var gallery_btn: Button = Button.new()
	gallery_btn.text = "All 44 Models"
	gallery_btn.pressed.connect(_on_gallery_pressed)
	buttons.add_child(gallery_btn)

func _on_preset_pressed(boss_id: String, arena_id: String) -> void:
	switch_requested.emit(boss_id, arena_id)

func _on_gallery_pressed() -> void:
	gallery_requested.emit()

func _process(delta: float) -> void:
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
			banner_label.visible = false
	if dialogue_timer > 0.0:
		dialogue_timer -= delta
		if dialogue_timer <= 0.0:
			dialogue_panel.visible = false

func _refresh() -> void:
	asta_bar.value = GameState.asta_hp
	surge_bar.value = GameState.anti_magic
	boss_bar.value = GameState.boss_hp
	boss_label.text = "%s - %s" % [GameState.boss_name, GameState.boss_title]

func _on_spell_shout(caster: String, attribute: String, spell_name: String, _color: Color, is_player: bool) -> void:
	var txt: String = "%s - %s\n%s" % [caster.to_upper(), attribute, spell_name]
	if is_player:
		shout_left_label.text = txt
		shout_left.visible = true
		shout_left_timer = 1.65
	else:
		shout_right_label.text = txt
		shout_right.visible = true
		shout_right_timer = 1.65

func _on_banner(text: String) -> void:
	banner_label.text = text
	banner_label.visible = true
	banner_timer = 1.5

func _on_dialogue(speaker: String, text: String) -> void:
	dialogue_label.text = "%s: %s" % [speaker, text]
	dialogue_panel.visible = true
	dialogue_timer = 4.2
