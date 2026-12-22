extends Control

## Custom vector-drawn 5-leaf Black Clover crest emblem for Main Menu and HUD badges.

@export var accent_color: Color = Color(0.95, 0.24, 0.36, 1.0)
@export var gold_color: Color = Color(0.92, 0.74, 0.34, 1.0)
@export var leaf_count: int = 5

func _draw() -> void:
	var c: Vector2 = size * 0.5
	var r: float = minf(size.x, size.y) * 0.46
	draw_circle(c, r, Color(0.05, 0.06, 0.10, 0.94))
	draw_arc(c, r, 0.0, TAU, 36, gold_color, maxf(1.8, r * 0.09), true)
	draw_arc(c, r * 0.80, 0.0, TAU, 28, Color(gold_color.r, gold_color.g, gold_color.b, 0.38), 1.0, true)

	var leaf_r: float = r * 0.28
	var dist: float = r * 0.33
	for i: int in range(leaf_count):
		var ang: float = -PI * 0.5 + float(i) * (TAU / float(leaf_count))
		var lp: Vector2 = c + Vector2(cos(ang), sin(ang)) * dist
		draw_circle(lp, leaf_r, accent_color)
		draw_arc(lp, leaf_r, 0.0, TAU, 16, Color(gold_color.r, gold_color.g, gold_color.b, 0.55), 1.0, true)

	draw_circle(c, r * 0.17, Color(0.06, 0.07, 0.11, 1.0))
	draw_circle(c, r * 0.11, gold_color)
