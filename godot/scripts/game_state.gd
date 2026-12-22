extends Node

## Global game state, 7-chapter story progression, and live combat HUD telemetry for Godot 4.8.

signal hud_updated
signal spell_shouted(caster: String, attribute: String, spell_name: String, color: Color, is_player: bool)
signal banner_shown(text: String)
@warning_ignore("unused_signal")
signal dialogue_requested(speaker: String, text: String)
@warning_ignore("unused_signal")
signal boss_defeated(boss_name: String, is_story: bool, has_next: bool)
@warning_ignore("unused_signal")
signal screen_flash(color: Color, strength: float)

const SAVE_PATH: String = "user://save.json"

var story_chapters: Array = [
	{"id": "ch1_hage", "label": "CH. 1  -  HAGE VILLAGE", "title": "Grimoire Tower vs. Revchi", "boss_id": "revchi", "arena_id": "hage_village"},
	{"id": "ch2_exam", "label": "CH. 2  -  MAGIC EXAM", "title": "Colosseum vs. Sekke", "boss_id": "sekke", "arena_id": "colosseum"},
	{"id": "ch3_bulls", "label": "CH. 3  -  BLACK BULLS", "title": "Baptism vs. Magna", "boss_id": "magna", "arena_id": "colosseum"},
	{"id": "ch4_yami", "label": "CH. 4  -  CAPTAIN'S SPAR", "title": "Bulls HQ vs. Yami", "boss_id": "yami", "arena_id": "bulls_exterior"},
	{"id": "ch5_saussy", "label": "CH. 5  -  SAUSSY VILLAGE", "title": "Boar Hunt vs. Heath", "boss_id": "heath", "arena_id": "saussy_village"},
	{"id": "ch6_lotus", "label": "CH. 6  -  DUNGEON ENTRY", "title": "Smoke Trap vs. Lotus", "boss_id": "lotus", "arena_id": "dungeon"},
	{"id": "ch7_mars", "label": "CH. 7  -  TREASURE VAULT", "title": "Diamond vs. Mars", "boss_id": "mars", "arena_id": "dungeon"}
]

var current_scene_id: String = "hage_village"
var pending_boss_id: String = "revchi"
var pending_arena_id: String = "hage_village"
var story_mode: bool = true
var chapter_index: int = 0
var unlocked_chapter: int = 0
var saussy_mist_cleared: bool = false

var asta_hp: float = 100.0
var asta_max_hp: float = 100.0
var guard_stamina: float = 100.0
var sprint_stamina: float = 100.0
var anti_magic: float = 40.0
var surge_timer: float = 0.0
var hit_streak: int = 0
var streak_timer: float = 0.0
var equipped_sword: String = "slayer"
var demon_dweller_unlocked: bool = true

var wave_cd: float = 0.0
var wave_max_cd: float = 3.2
var dash_cd: float = 0.0
var dash_max_cd: float = 2.6
var is_blocking: bool = false

var boss_id: String = "revchi"
var boss_name: String = "REVCHI"
var boss_title: String = "Chain Magic"
var boss_hp: float = 100.0
var boss_phase: int = 1
var boss_is_defeated: bool = false

var story_flags: Dictionary = {}

func _ready() -> void:
	load_game()

func get_current_chapter() -> Dictionary:
	var idx: int = clampi(chapter_index, 0, story_chapters.size() - 1)
	if typeof(story_chapters[idx]) == TYPE_DICTIONARY:
		return story_chapters[idx] as Dictionary
	return {}

func start_new_game() -> void:
	story_mode = true
	chapter_index = 0
	unlocked_chapter = 0
	saussy_mist_cleared = false
	equipped_sword = "slayer"
	story_flags = {}
	pending_boss_id = "revchi"
	pending_arena_id = "hage_village"
	save_game()

func continue_story() -> void:
	story_mode = true
	chapter_index = clampi(unlocked_chapter, 0, story_chapters.size() - 1)
	var ch: Dictionary = get_current_chapter()
	pending_boss_id = str(ch.get("boss_id", "revchi"))
	pending_arena_id = str(ch.get("arena_id", "hage_village"))

func select_chapter(idx: int) -> void:
	story_mode = true
	chapter_index = clampi(idx, 0, story_chapters.size() - 1)
	var ch: Dictionary = get_current_chapter()
	pending_boss_id = str(ch.get("boss_id", "revchi"))
	pending_arena_id = str(ch.get("arena_id", "hage_village"))

func advance_chapter() -> bool:
	if chapter_index + 1 >= story_chapters.size():
		return false
	chapter_index += 1
	if chapter_index > unlocked_chapter:
		unlocked_chapter = chapter_index
	var ch: Dictionary = get_current_chapter()
	pending_boss_id = str(ch.get("boss_id", "heath"))
	pending_arena_id = str(ch.get("arena_id", "saussy_village"))
	save_game()
	return true

func mark_chapter_cleared() -> void:
	if story_mode and chapter_index >= unlocked_chapter and chapter_index + 1 < story_chapters.size():
		unlocked_chapter = chapter_index + 1
		save_game()

func reset_fight(new_boss_id: String, new_boss_name: String, new_boss_title: String) -> void:
	boss_id = new_boss_id
	boss_name = new_boss_name
	boss_title = new_boss_title
	boss_hp = 100.0
	boss_phase = 1
	boss_is_defeated = false
	asta_hp = asta_max_hp
	guard_stamina = 100.0
	sprint_stamina = 100.0
	hit_streak = 0
	streak_timer = 0.0
	wave_cd = 0.0
	dash_cd = 0.0
	is_blocking = false
	if new_boss_id == "heath":
		saussy_mist_cleared = false
	hud_updated.emit()

func add_hit_streak(amount: int) -> void:
	hit_streak += 1
	streak_timer = 4.0
	anti_magic = clampf(anti_magic + float(amount), 0.0, 100.0)
	if anti_magic >= 100.0 and surge_timer <= 0.0:
		surge_timer = 6.0
		banner_shown.emit("ANTI-MAGIC SURGE!")
		screen_flash.emit(Color(1.0, 0.16, 0.34, 1.0), 0.38)
	hud_updated.emit()

func switch_sword() -> void:
	if not demon_dweller_unlocked:
		return
	equipped_sword = "dweller" if equipped_sword == "slayer" else "slayer"
	banner_shown.emit("DEMON-DWELLER SWORD" if equipped_sword == "dweller" else "DEMON-SLAYER SWORD")
	hud_updated.emit()

func emit_shout(caster: String, attribute: String, spell_name: String, hex_color: String, is_player: bool = false) -> void:
	spell_shouted.emit(caster, attribute, spell_name, Color.from_string(hex_color, Color.WHITE), is_player)

func save_game() -> void:
	var data: Dictionary = {
		"equipped_sword": equipped_sword,
		"demon_dweller_unlocked": demon_dweller_unlocked,
		"saussy_mist_cleared": saussy_mist_cleared,
		"unlocked_chapter": unlocked_chapter,
		"story_flags": story_flags
	}
	var file: FileAccess = FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if file != null:
		file.store_string(JSON.stringify(data))
		file.close()

func load_game() -> void:
	if not FileAccess.file_exists(SAVE_PATH):
		return
	var file: FileAccess = FileAccess.open(SAVE_PATH, FileAccess.READ)
	if file == null:
		return
	var parsed: Variant = JSON.parse_string(file.get_as_text())
	file.close()
	if typeof(parsed) == TYPE_DICTIONARY:
		var d: Dictionary = parsed as Dictionary
		equipped_sword = str(d.get("equipped_sword", "slayer"))
		demon_dweller_unlocked = bool(d.get("demon_dweller_unlocked", true))
		saussy_mist_cleared = bool(d.get("saussy_mist_cleared", false))
		unlocked_chapter = int(d.get("unlocked_chapter", 0))
		var sf: Variant = d.get("story_flags", {})
		if typeof(sf) == TYPE_DICTIONARY:
			story_flags = sf as Dictionary
