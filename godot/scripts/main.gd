extends Node3D

## Main playable scene controller for Clover Chronicle 3D (Godot 4.8).
## Handles chapter progression from Hage Village (Ch. 1) onward, boss intros,
## rematch/next-chapter flow, pause menu, and smooth arena camera framing.

@onready var world_env: WorldEnvironment = $WorldEnvironment
@onready var arena: Node3D = $Arena
@onready var asta: CharacterBody3D = $Asta
@onready var boss: CharacterBody3D = $Boss
@onready var cam: Camera3D = $Camera3D
@onready var hud: CanvasLayer = $HUD

var current_boss_id: String = "revchi"
var current_arena_id: String = "hage_village"

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_PAUSABLE
	hud.process_mode = Node.PROCESS_MODE_ALWAYS
	asta.set("boss_node", boss)
	boss.set("player_node", asta)
	boss.set("arena_node", arena)
	hud.connect("switch_requested", _load_match)
	hud.connect("gallery_requested", _open_showcase)
	hud.connect("main_menu_requested", _open_main_menu)
	hud.connect("next_chapter_requested", _on_next_chapter)
	hud.connect("rematch_requested", _on_rematch)
	hud.connect("new_game_requested", _on_new_game)

	var pb: Variant = GameState.get("pending_boss_id")
	var pa: Variant = GameState.get("pending_arena_id")
	var start_boss: String = str(pb) if pb != null else "revchi"
	var start_arena: String = str(pa) if pa != null else "hage_village"
	_load_match(start_boss, start_arena)

func _load_match(boss_id: String, arena_id: String) -> void:
	get_tree().paused = false
	current_boss_id = boss_id
	current_arena_id = arena_id
	for b: Node in get_tree().get_nodes_in_group("magic_bolts"):
		b.queue_free()

	var titles: Dictionary = {
		"revchi": ["REVCHI", "Chain Magic"],
		"heath": ["HEATH GRICE", "Ice Magic - Mist"],
		"magna": ["MAGNA SWING", "Fire Magic"],
		"sekke": ["SEKKE BRONZAZZA", "Bronze Creation Magic"],
		"mars": ["MARS", "Mineral & Fire Magic"],
		"yami": ["YAMI SUKEHIRO", "Dark Magic"],
		"lotus": ["LOTUS WHOMALT", "Smoke Magic"],
	}
	var info_var: Variant = titles.get(boss_id, [boss_id.to_upper(), "Magic"])
	var info: Array = info_var if info_var is Array else [boss_id.to_upper(), "Magic"]
	GameState.reset_fight(boss_id, str(info[0]), str(info[1]))
	var radius: float = float(arena.call("setup_scene", arena_id, world_env))
	asta.set("arena_radius", radius)
	asta.global_position = Vector3(-4.5, 0.25, 2.2)
	boss.global_position = Vector3(4.5, 0.25, -3.8)
	boss.call("load_boss_model", boss_id)
	_play_intro_line(boss_id)

func _play_intro_line(boss_id: String) -> void:
	match boss_id:
		"revchi":
			GameState.dialogue_requested.emit("Revchi", "Hand over that four-leaf grimoire! No magic means you're nothing!")
		"sekke":
			GameState.dialogue_requested.emit("Sekke", "Buh-ha! You'll make the perfect stepping stone for me in the Magic Knights Exam!")
		"magna":
			GameState.dialogue_requested.emit("Magna", "Think you're worthy of the Black Bulls robe? Take my exploding fireballs, shrimp!")
		"yami":
			GameState.dialogue_requested.emit("Yami", "Quit whining and surpass your limits right here, right now!")
		"heath":
			GameState.dialogue_requested.emit("Noelle", "Asta, watch out! The mist is freezing solid - we have to protect the villagers!")
		"lotus":
			GameState.dialogue_requested.emit("Lotus", "Sorry, kids. I'm just a humble man trying to feed my family... inside this smoke!")
		"mars":
			GameState.dialogue_requested.emit("Mars", "Weakness is a sin. I will crush everything in the Clover Kingdom's path!")

func _on_next_chapter() -> void:
	if bool(GameState.call("advance_chapter")):
		var pb: Variant = GameState.get("pending_boss_id")
		var pa: Variant = GameState.get("pending_arena_id")
		_load_match(str(pb), str(pa))
	else:
		_open_main_menu()

func _on_rematch() -> void:
	_load_match(current_boss_id, current_arena_id)

func _on_new_game() -> void:
	GameState.call("start_new_game")
	_load_match("revchi", "hage_village")

func _open_showcase() -> void:
	get_tree().paused = false
	get_tree().change_scene_to_file("res://scenes/asset_showcase.tscn")

func _open_main_menu() -> void:
	get_tree().paused = false
	get_tree().change_scene_to_file("res://scenes/main_menu.tscn")

func _physics_process(delta: float) -> void:
	if asta == null or boss == null:
		return
	var mid: Vector3 = (asta.global_position + boss.global_position) * 0.5
	var desired: Vector3 = Vector3(mid.x * 0.65, 5.2, mid.z + 12.2)
	cam.global_position = cam.global_position.lerp(desired, clampf(4.5 * delta, 0.0, 1.0))
	cam.look_at(mid + Vector3(0.0, 1.35, 0.0), Vector3.UP)
