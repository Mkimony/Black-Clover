extends RefCounted

## Universal procedural rig animator for exported Black Clover .glb characters.
## Detects exact shoulder, hip, neck, and cape pivot nodes inside each .glb scene
## and drives smooth breathing, leg strides, arm swings, 3-hit sword combos, blocking,
## dodging, spell casting, and boss defeat collapse animations.

var model_root: Node3D = null
var head: Node3D = null
var left_arm: Node3D = null
var right_arm: Node3D = null
var left_leg: Node3D = null
var right_leg: Node3D = null
var cape: Node3D = null

var head_base: Vector3 = Vector3.ZERO
var la_base: Vector3 = Vector3.ZERO
var ra_base: Vector3 = Vector3.ZERO
var ll_base: Vector3 = Vector3.ZERO
var rl_base: Vector3 = Vector3.ZERO
var cape_base: Vector3 = Vector3.ZERO
var root_base_pos: Vector3 = Vector3.ZERO
var anim_phase: float = 0.0

func bind_model(root: Node3D) -> void:
	model_root = root
	head = null
	left_arm = null
	right_arm = null
	left_leg = null
	right_leg = null
	cape = null
	if model_root == null:
		return
	root_base_pos = model_root.position
	anim_phase = randf() * TAU

	var skeleton_parent: Node = _find_limb_parent(model_root)
	if skeleton_parent == null:
		return

	for child: Node in skeleton_parent.get_children():
		if not (child is Node3D):
			continue
		if child.get_child_count() < 2:
			continue
		var n: Node3D = child
		var p: Vector3 = n.position
		if absf(p.x) < 0.08 and p.y > 0.98 and head == null:
			head = n
			head_base = n.rotation
		elif p.x < -0.28 and p.y > 0.48 and left_arm == null:
			left_arm = n
			la_base = n.rotation
		elif p.x > 0.28 and p.y > 0.48 and right_arm == null:
			right_arm = n
			ra_base = n.rotation
		elif p.x < -0.08 and p.y < 0.14 and left_leg == null:
			left_leg = n
			ll_base = n.rotation
		elif p.x > 0.08 and p.y < 0.14 and right_leg == null:
			right_leg = n
			rl_base = n.rotation
		elif absf(p.x) < 0.08 and p.z < -0.10 and cape == null:
			cape = n
			cape_base = n.rotation

func _find_limb_parent(root: Node) -> Node:
	var best: Node = null
	var best_score: int = 0
	var stack: Array[Node] = [root]
	while not stack.is_empty():
		var cur: Node = stack.pop_back()
		var score: int = 0
		for child: Node in cur.get_children():
			if child is Node3D and child.get_child_count() >= 2:
				var p: Vector3 = (child as Node3D).position
				if (absf(p.x) > 0.08 or p.y > 0.98):
					score += 1
		if score > best_score:
			best_score = score
			best = cur
		if cur.get_child_count() > 0:
			for child: Node in cur.get_children():
				if child.get_child_count() >= 3:
					stack.append(child)
	return best

func update_pose(state: String, delta: float, state_timer: float = 0.0, combo_step: int = 0, cast_pulse: float = 0.0) -> void:
	if model_root == null:
		return
	anim_phase += delta
	var w: float = clampf(14.0 * delta, 0.0, 1.0)
	var slow_w: float = clampf(7.5 * delta, 0.0, 1.0)

	var target_root_rot: Vector3 = Vector3.ZERO
	var target_root_y: float = root_base_pos.y
	var target_la: Vector3 = la_base
	var target_ra: Vector3 = ra_base
	var target_ll: Vector3 = ll_base
	var target_rl: Vector3 = rl_base
	var target_head: Vector3 = head_base
	var target_cape: Vector3 = cape_base

	var t: float = anim_phase

	if state == "defeated":
		var fall: float = clampf(state_timer * 1.5, 0.0, 1.0)
		var eased: float = 1.0 - pow(1.0 - fall, 3.0)
		target_root_rot = Vector3(-1.48 * eased, 0.25 * eased, 0.22 * eased)
		target_root_y = root_base_pos.y + 0.14 * (1.0 - eased)
		target_la = la_base + Vector3(-0.35 * eased, 0.0, -0.55 * eased)
		target_ra = ra_base + Vector3(-0.4 * eased, 0.0, 0.45 * eased)
		target_ll = ll_base + Vector3(0.18 * eased, 0.0, -0.1 * eased)
		target_rl = rl_base + Vector3(-0.12 * eased, 0.0, 0.12 * eased)
		target_head = head_base + Vector3(0.28 * eased, -0.25 * eased, 0.0)
		target_cape = cape_base + Vector3(0.1 * eased, 0.0, 0.0)
		_apply(target_root_rot, target_root_y, target_head, target_la, target_ra, target_ll, target_rl, target_cape, clampf(8.0 * delta, 0.0, 1.0))
		return

	if state == "run" or state == "sprint":
		var freq: float = 15.0 if state == "sprint" else 11.2
		var amp_leg: float = 0.88 if state == "sprint" else 0.65
		var amp_arm: float = 0.72 if state == "sprint" else 0.48
		var lean: float = -0.26 if state == "sprint" else -0.12
		var s: float = sin(t * freq)
		target_root_y = root_base_pos.y + absf(s) * (0.13 if state == "sprint" else 0.08)
		target_root_rot = Vector3(lean, s * 0.06, -s * 0.03)
		target_ll = ll_base + Vector3(s * amp_leg, 0.0, 0.0)
		target_rl = rl_base + Vector3(-s * amp_leg, 0.0, 0.0)
		target_la = la_base + Vector3(-s * amp_arm, 0.0, -0.12)
		target_ra = ra_base + Vector3(-0.35 + s * (amp_arm * 0.55), 0.0, 0.18)
		target_head = head_base + Vector3(-lean * 0.65, 0.0, 0.0)
		target_cape = cape_base + Vector3(0.45 + absf(s) * 0.25, 0.0, 0.0)
	elif state == "slash":
		var p: float = clampf(state_timer / 0.30, 0.0, 1.0)
		var swing: float = sin(p * PI)
		if combo_step == 0:
			target_root_rot = Vector3(-0.18, -0.45 + p * 0.95, 0.0)
			target_ra = ra_base + Vector3(-2.15 + p * 2.95, -0.35, -0.45 + p * 0.95)
			target_la = la_base + Vector3(0.55, 0.0, -0.45)
		elif combo_step == 1:
			target_root_rot = Vector3(-0.20, 0.50 - p * 1.05, 0.0)
			target_ra = ra_base + Vector3(0.65 - p * 2.85, 0.45, 0.55 - p * 1.1)
			target_la = la_base + Vector3(-0.45, 0.0, -0.5)
		else:
			target_root_rot = Vector3(-0.28, -0.6 + p * 1.3, 0.0)
			target_ra = ra_base + Vector3(-2.75 + p * 3.85, -0.1, 0.2)
			target_la = la_base + Vector3(-2.1 + p * 2.6, 0.0, -0.25)
		target_ll = ll_base + Vector3(-0.45 * swing, 0.0, 0.0)
		target_rl = rl_base + Vector3(0.45 * swing, 0.0, 0.0)
		target_cape = cape_base + Vector3(0.55 * swing, 0.0, 0.0)
		target_head = head_base + Vector3(0.12, -target_root_rot.y * 0.5, 0.0)
		w = clampf(24.0 * delta, 0.0, 1.0)
	elif state == "block":
		target_root_rot = Vector3(-0.10, -0.28, 0.0)
		target_ra = ra_base + Vector3(-1.35, 0.72, -0.78)
		target_la = la_base + Vector3(-1.15, -0.48, 0.45)
		target_ll = ll_base + Vector3(-0.28, 0.0, 0.0)
		target_rl = rl_base + Vector3(0.28, 0.0, 0.0)
		target_head = head_base + Vector3(0.06, 0.24, 0.0)
		target_cape = cape_base + Vector3(0.18, 0.0, 0.0)
		w = clampf(18.0 * delta, 0.0, 1.0)
	elif state == "dodge":
		target_root_rot = Vector3(-0.48, 0.25, 0.14)
		target_root_y = root_base_pos.y + 0.18
		target_ra = ra_base + Vector3(0.65, 0.0, 0.45)
		target_la = la_base + Vector3(0.65, 0.0, -0.45)
		target_ll = ll_base + Vector3(-0.55, 0.0, 0.0)
		target_rl = rl_base + Vector3(0.75, 0.0, 0.0)
		target_cape = cape_base + Vector3(0.85, 0.0, 0.0)
		w = clampf(20.0 * delta, 0.0, 1.0)
	elif state == "dash":
		target_root_rot = Vector3(-0.52, -0.15, 0.0)
		target_root_y = root_base_pos.y + 0.06
		target_ra = ra_base + Vector3(-1.55, 0.0, 0.05)
		target_la = la_base + Vector3(0.92, 0.0, -0.35)
		target_ll = ll_base + Vector3(0.75, 0.0, 0.0)
		target_rl = rl_base + Vector3(-0.85, 0.0, 0.0)
		target_cape = cape_base + Vector3(0.95, 0.0, 0.0)
		w = clampf(22.0 * delta, 0.0, 1.0)
	elif state == "cast":
		var cp: float = clampf(cast_pulse, 0.0, 1.0)
		target_root_rot = Vector3(0.08 * cp, sin(t * 2.0) * 0.06, 0.0)
		target_root_y = root_base_pos.y + sin(t * 3.0) * 0.05
		target_ra = ra_base + Vector3(-1.65 - 0.35 * cp, -0.25, 0.35 * cp)
		target_la = la_base + Vector3(-1.35 * cp, 0.2, -0.42 * cp)
		target_head = head_base + Vector3(-0.08 * cp, 0.0, 0.0)
		target_cape = cape_base + Vector3(0.32 + 0.28 * cp, 0.0, 0.0)
		w = clampf(12.0 * delta, 0.0, 1.0)
	else:
		# Lively idle breathing, arm sway, gentle head look, cape flutter
		var b: float = sin(t * 2.4)
		target_root_y = root_base_pos.y + b * 0.025
		target_root_rot = Vector3(0.0, sin(t * 1.1) * 0.03, 0.0)
		target_la = la_base + Vector3(b * 0.05, 0.0, -0.10 - b * 0.03)
		target_ra = ra_base + Vector3(-0.12 - b * 0.05, 0.0, 0.12 + b * 0.03)
		target_ll = ll_base + Vector3(-0.04, 0.0, -0.02)
		target_rl = rl_base + Vector3(0.04, 0.0, 0.02)
		target_head = head_base + Vector3(b * 0.035, sin(t * 0.9) * 0.08, 0.0)
		target_cape = cape_base + Vector3(0.10 + sin(t * 3.1) * 0.07, 0.0, 0.0)
		w = slow_w

	_apply(target_root_rot, target_root_y, target_head, target_la, target_ra, target_ll, target_rl, target_cape, w)

func _apply(r_rot: Vector3, r_y: float, h: Vector3, la: Vector3, ra: Vector3, ll: Vector3, rl: Vector3, cp: Vector3, w: float) -> void:
	model_root.rotation.x = lerp(model_root.rotation.x, r_rot.x, w)
	model_root.rotation.y = lerp(model_root.rotation.y, r_rot.y, w)
	model_root.rotation.z = lerp(model_root.rotation.z, r_rot.z, w)
	model_root.position.y = lerp(model_root.position.y, r_y, w)
	if head != null:
		head.rotation = head.rotation.lerp(h, w)
	if left_arm != null:
		left_arm.rotation = left_arm.rotation.lerp(la, w)
	if right_arm != null:
		right_arm.rotation = right_arm.rotation.lerp(ra, w)
	if left_leg != null:
		left_leg.rotation = left_leg.rotation.lerp(ll, w)
	if right_leg != null:
		right_leg.rotation = right_leg.rotation.lerp(rl, w)
	if cape != null:
		cape.rotation = cape.rotation.lerp(cp, w)
