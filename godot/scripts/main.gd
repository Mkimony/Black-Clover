extends Node3D

## Main playable scene controller for Clover Chronicle 3D (Godot 4.8).
## Loads all exported .glb arenas, characters, and VFX props straight from res://assets/models/.

@onready var world_env: WorldEnvironment = $WorldEnvironment
@onready var arena: Node3D = $Arena
@onready var asta: AstaController = $Asta
@onready var boss: BossAI = $Boss
@onready var cam: Camera3D = $Camera3D
@onready var hud: CanvasLayer = $HUD

func _ready() -> void:
	asta.boss_node = boss
	boss.player_node = asta
	boss.arena_node = arena
	hud.switch_requested.connect(_load_match)
	hud.gallery_requested.connect(_open_showcase)
	_load_match("heath", "saussy_village")

func _load_match(boss_id: String, arena_id: String) -> void:
	for b in get_tree().get_nodes_in_group("magic_bolts"):
		b.queue_free()

	var titles := {
		"heath": ["HEATH GRICE", "Ice Magic · Mist"],
		"magna": ["MAGNA SWING", "Fire Magic"],
		"sekke": ["SEKKE BRONZAZZA", "Bronze Creation Magic"],
		"mars": ["MARS", "Mineral & Fire Magic"],
		"yami": ["YAMI SUKEHIRO", "Dark Magic"],
		"lotus": ["LOTUS WHOMALT", "Smoke Magic"],
	}
	var info: Array = titles.get(boss_id, [boss_id.to_upper(), "Magic"])
	GameState.reset_fight(boss_id, info[0], info[1])
	var radius: float = arena.setup_scene(arena_id, world_env)
	asta.arena_radius = radius
	asta.global_position = Vector3(-4.5, 0.25, 2.2)
	boss.global_position = Vector3(4.5, 0.25, -3.8)
	boss.load_boss_model(boss_id)

func _open_showcase() -> void:
	get_tree().change_scene_to_file("res://scenes/asset_showcase.tscn")

func _physics_process(delta: float) -> void:
	if not asta or not boss:
		return
	var mid := (asta.global_position + boss.global_position) * 0.5
	var desired := Vector3(mid.x * 0.65, 5.2, mid.z + 12.2)
	cam.global_position = cam.global_position.lerp(desired, clampf(4.5 * delta, 0.0, 1.0))
	cam.look_at(mid + Vector3(0, 1.35, 0), Vector3.UP)
