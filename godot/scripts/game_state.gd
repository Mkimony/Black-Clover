extends Node

## Global game state autoload for Clover Chronicle 3D (Godot 4.8)

signal hud_updated
signal spell_shouted(caster: String, attribute: String, spell_name: String, color: Color, is_player: bool)
signal banner_shown(text: String)
@warning_ignore("unused_signal")
signal dialogue_requested(speaker: String, text: String)

const SAVE_PATH: String = "user://save.json"

var current_scene_id: String = "saussy_village"
var pending_boss_id: String = "heath"
var pending_arena_id: String = "saussy_village"
var saussy_mist_cleared: bool = false

var asta_hp: float = 100.0
var asta_max_hp: float = 100.0
var guard_stamina: float = 100.0
var sprint_stamina: float = 100.0
var anti_magic: float = 40.0
var surge_timer: float = 0.0
var hit_streak: int = 0
var equipped_sword: String = "slayer" # "slayer" or "dweller"
var demon_dweller_unlocked: bool = true

var boss_id: String = "heath"
var boss_name: String = "HEATH GRICE"
var boss_title: String = "Ice Magic - Mist"
var boss_hp: float = 100.0
var boss_phase: int = 1

var story_flags: Dictionary = {}

func _ready() -> void:
	load_game()

func reset_fight(new_boss_id: String, new_boss_name: String, new_boss_title: String) -> void:
	boss_id = new_boss_id
	boss_name = new_boss_name
	boss_title = new_boss_title
	boss_hp = 100.0
	boss_phase = 1
	asta_hp = asta_max_hp
	guard_stamina = 100.0
	sprint_stamina = 100.0
	hit_streak = 0
	if new_boss_id == "heath":
		saussy_mist_cleared = false
	hud_updated.emit()

func add_hit_streak(amount: int) -> void:
	hit_streak += 1
	anti_magic = clampf(anti_magic + float(amount), 0.0, 100.0)
	if anti_magic >= 100.0 and surge_timer <= 0.0:
		surge_timer = 6.0
		banner_shown.emit("ANTI-MAGIC SURGE!")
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
		"story_flags": story_flags,
	}
	var file: FileAccess = FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if file:
		file.store_string(JSON.stringify(data))
		file.close()

func load_game() -> void:
	if not FileAccess.file_exists(SAVE_PATH):
		return
	var file: FileAccess = FileAccess.open(SAVE_PATH, FileAccess.READ)
	if not file:
		return
	var parsed = JSON.parse_string(file.get_as_text())
	file.close()
	if typeof(parsed) == TYPE_DICTIONARY:
		equipped_sword = str(parsed.get("equipped_sword", "slayer"))
		demon_dweller_unlocked = bool(parsed.get("demon_dweller_unlocked", true))
		saussy_mist_cleared = bool(parsed.get("saussy_mist_cleared", false))
		story_flags = parsed.get("story_flags", {})
