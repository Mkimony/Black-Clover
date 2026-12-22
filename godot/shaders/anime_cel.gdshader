shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_back, diffuse_toon, specular_toon;

// Anime cel/toon shader ready for exported Three.js .glb characters & props in Godot 4.8.
uniform vec4 albedo_color : source_color = vec4(1.0);
uniform sampler2D albedo_texture : source_color, hint_default_white;
uniform vec4 shadow_tint : source_color = vec4(0.62, 0.66, 0.80, 1.0);
uniform vec4 rim_color : source_color = vec4(1.0, 0.94, 0.82, 1.0);
uniform float rim_strength : hint_range(0.0, 1.5) = 0.45;
uniform float rim_threshold : hint_range(0.1, 0.95) = 0.62;
uniform float shadow_cut : hint_range(0.0, 1.0) = 0.35;

void fragment() {
	vec4 tex = texture(albedo_texture, UV) * albedo_color;
	ALBEDO = tex.rgb;
	ROUGHNESS = 0.72;
	METALLIC = 0.08;
}

void light() {
	float ndl = dot(NORMAL, LIGHT);
	float band = smoothstep(shadow_cut - 0.05, shadow_cut + 0.05, ndl);
	vec3 lit = mix(ALBEDO * shadow_tint.rgb, ALBEDO, band);

	float fresnel = 1.0 - max(dot(NORMAL, VIEW), 0.0);
	float rim = smoothstep(rim_threshold - 0.06, rim_threshold + 0.06, fresnel * max(ndl, 0.15));

	DIFFUSE_LIGHT += (lit + rim_color.rgb * rim * rim_strength) * LIGHT_COLOR * ATTENUATION;
}
