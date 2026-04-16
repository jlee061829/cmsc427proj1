"use strict";

//
// Shaders
//
const vertexShaderSource = `#version 300 es
in vec4 a_position;
in vec3 a_color;
in vec3 a_normal;
in vec2 a_texcoord;

uniform mat4 u_matrix;
uniform mat4 u_world;
uniform mat4 u_worldInverseTranspose;

out vec3 v_color;
out vec3 v_normal;
out vec3 v_worldPos;
out vec2 v_texcoord;

void main() {
  gl_Position = u_matrix * a_position;
  v_color     = a_color;
  v_normal    = mat3(u_worldInverseTranspose) * a_normal;
  v_worldPos  = (u_world * a_position).xyz;
}
`;

const diffuseFragShader = `#version 300 es
precision highp float;

in vec3 v_color;
in vec3 v_normal;
in vec3 v_worldPos;

uniform vec3 u_lightPositions[3];
uniform vec3 u_lightColors[3];
uniform float u_ambient;

out vec4 outColor;

void main() {
  vec3 normal = normalize(v_normal);
  vec3 light  = vec3(u_ambient);

  for (int i = 0; i < 3; i++) {
    vec3 toLight = normalize(u_lightPositions[i] - v_worldPos);
    float diff   = max(dot(normal, toLight), 0.0);
    light += diff * u_lightColors[i];
  }

  outColor = vec4(v_color * light, 1.0);
}
`;

const specularFragShader = `#version 300 es
precision highp float;

in vec3 v_color;
in vec3 v_normal;
in vec3 v_worldPos;

uniform vec3 u_lightPositions[3];
uniform vec3 u_lightColors[3];
uniform vec3 u_viewPosition;
uniform float u_ambient;
uniform float u_shininess;

out vec4 outColor;

void main() {
  vec3 normal  = normalize(v_normal);
  vec3 toView  = normalize(u_viewPosition - v_worldPos);
  vec3 light   = vec3(u_ambient);
  vec3 specular = vec3(0.0);

  for (int i = 0; i < 3; i++) {
    vec3 toLight   = normalize(u_lightPositions[i] - v_worldPos);
    float diff     = max(dot(normal, toLight), 0.0);
    light += diff * u_lightColors[i];

    vec3 halfVec   = normalize(toLight + toView);
    float spec     = pow(max(dot(normal, halfVec), 0.0), u_shininess);
    specular += spec * u_lightColors[i];
  }

  outColor = vec4(v_color * light + specular * 0.4, 1.0);
}
`;

const emissiveFragShader = `#version 300 es
precision highp float;

in vec3 v_color;
in vec3 v_normal;
in vec3 v_worldPos;

uniform vec3 u_lightPositions[3];
uniform vec3 u_lightColors[3];
uniform vec3 u_viewPosition;
uniform float u_ambient;
uniform vec3 u_emissiveColor;

out vec4 outColor;

void main() {
  vec3 normal = normalize(v_normal);
  vec3 toView = normalize(u_viewPosition - v_worldPos);
  vec3 light  = vec3(u_ambient);

  for (int i = 0; i < 3; i++) {
    vec3 toLight = normalize(u_lightPositions[i] - v_worldPos);
    float diff   = max(dot(normal, toLight), 0.0);
    light += diff * u_lightColors[i];
  }

  // Rim glow: brighten edges facing away from camera
  float rim = 1.0 - max(dot(normal, toView), 0.0);
  rim = pow(rim, 2.0);

  vec3 col = v_color * light + u_emissiveColor * rim;
  outColor = vec4(col, 1.0);
}
`;

const textureFragShader = `#version 300 es
precision highp float;

in vec3 v_normal;
in vec3 v_worldPos;
in vec2 v_texcoord;

uniform vec3 u_lightPositions[3];
uniform vec3 u_lightColors[3];
uniform float u_ambient;
uniform sampler2D u_texture;

out vec4 outColor;

void main() {
  vec3 normal = normalize(v_normal);
  vec3 light  = vec3(u_ambient);

  for (int i = 0; i < 3; i++) {
    vec3 toLight = normalize(u_lightPositions[i] - v_worldPos);
    float diff   = max(dot(normal, toLight), 0.0);
    light += diff * u_lightColors[i];
  }

  vec4 texColor = texture(u_texture, v_texcoord);
  outColor = vec4(texColor.rgb * light, 1.0);
}
`;

const fragmentShaderSource = `#version 300 es
precision highp float;

in vec3 v_color;
out vec4 outColor;

void main() {
  outColor = vec4(v_color, 1.0);
}
`;
