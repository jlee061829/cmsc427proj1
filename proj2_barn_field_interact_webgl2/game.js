"use strict";

let gl;
let diffuseProg, specularProg, emissiveProg, textureProg;

const scene = {
  player: {
    position: [0, 0, 0],
    rotation: 0,
    radius: 2,
    speed: 0.4,
    rotationSpeed: 0.04,
    height: 8,
  },
  objects: [],
  ground: { size: 500 },
};

// Geometry arrays (twgl-compatible format from geometry.js)
const groundArrays = makeSquare();
const playerBaseArrays = makeCylinder(16, 8, 2);
const treeTrunkArrays = makeCylinder(12, 15, 2);
const treeCanopyArrays = makeSphere(16, 8);
const barnArrays = makeBarn();

// Override cylinder colors to blue for the player
const playerVertCount = playerBaseArrays.a_position.data.length / 3;
const blueColors = [];
for (let i = 0; i < playerVertCount; i++) {
  blueColors.push(0, 0, 1);
}
const playerArrays = {
  a_position: playerBaseArrays.a_position,
  a_normal:   playerBaseArrays.a_normal,
  a_color:    { numComponents: 3, data: blueColors },
  indices:    playerBaseArrays.indices,
};

// Mesh handles (bufferInfo + VAO), created in main()
let groundMesh, playerMesh;
let groundTexture;

const tree = {
  id: "tree",
  position: [30, 0, -40],
  radius: 10,
  trunkMesh: null,
  canopyMesh: null,
};

const barn = {
  id: "barn",
  position: [-40, 0, -20],
  radius: 18,
  mesh: null,
};

scene.objects.push(tree, barn);

// --- Input ---

const keys = {};
window.addEventListener("keydown", e => keys[e.key.toLowerCase()] = true);
window.addEventListener("keyup",   e => keys[e.key.toLowerCase()] = false);

// --- Helpers ---

function loadTexture(url) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  // 1x1 green placeholder while image loads
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
    new Uint8Array([60, 179, 113, 255]));
  const img = new Image();
  img.crossOrigin = "";
  img.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
  };
  img.src = url;
  return tex;
}

function forwardVector(rotation) {
  return [Math.sin(rotation), 0, Math.cos(rotation)];
}

function createMesh(arrays, prog) {
  const bufferInfo = twgl.createBufferInfoFromArrays(gl, arrays);
  const vao = twgl.createVAOFromBufferInfo(gl, prog, bufferInfo);
  return { bufferInfo, vao, prog };
}

function drawMesh(mesh, worldMatrix, viewProjMatrix, extraUniforms) {
  const prog = mesh.prog;
  gl.useProgram(prog.program);
  gl.bindVertexArray(mesh.vao);

  const matrix = m4.multiply(viewProjMatrix, worldMatrix);

  twgl.setUniforms(prog, {
    u_matrix:             matrix,
    u_world:              worldMatrix,
    u_worldInverseTranspose: m4.transpose(m4.inverse(worldMatrix)),
    u_lightPositions: [80, 60, 80,   -60, 60, 30,   0, 40, -80],
    u_lightColors:    [1.0, 0.95, 0.8,   0.5, 0.6, 1.0,   0.6, 1.0, 0.5],
    u_ambient:        0.25,
    u_shininess:          64.0,
    u_viewPosition:       [0, 20, 0],
    u_emissiveColor:      [0.0, 0.05, 0.3],
    ...extraUniforms,
  });

  twgl.drawBufferInfo(gl, mesh.bufferInfo);
}

// --- Player Movement ---

function updatePlayer() {
  const p = scene.player;

  // TODO: Handle "a" key — rotate left (increase p.rotation by p.rotationSpeed)
  // TODO: Handle "d" key — rotate right (decrease p.rotation by p.rotationSpeed)
  if (keys["a"]) p.rotation += p.rotationSpeed;
  if (keys["d"]) p.rotation -= p.rotationSpeed;


  let forward = 0;
  // TODO: Handle "w" key — move forward (set forward = 1)
  if (keys["w"]) forward = 1; 
  if (keys["s"]) forward = -1;

  if (forward !== 0) {
    const dir = forwardVector(p.rotation);
    const nextPos = [
      p.position[0] + dir[0] * forward * p.speed,
      0,
      p.position[2] + dir[2] * forward * p.speed,
    ];

    const fieldHalfSize = scene.ground.size / 2;
    const maxX = fieldHalfSize - p.radius;
    const maxZ = fieldHalfSize - p.radius;
    nextPos[0] = Math.max(-maxX, Math.min(maxX, nextPos[0]));
    nextPos[2] = Math.max(-maxZ, Math.min(maxZ, nextPos[2]));

    if (!collides(nextPos, p.radius)) {
      p.position = nextPos;
    }
  }

  p.position[1] = 0;
  const fieldHalfSize = scene.ground.size / 2;
  const maxX = fieldHalfSize - p.radius;
  const maxZ = fieldHalfSize - p.radius;
  p.position[0] = Math.max(-maxX, Math.min(maxX, p.position[0]));
  p.position[2] = Math.max(-maxZ, Math.min(maxZ, p.position[2]));
}

function collides(pos, radius) {
  for (const obj of scene.objects) {
    const dx = pos[0] - obj.position[0];
    const dz = pos[2] - obj.position[2];
    if (Math.sqrt(dx * dx + dz * dz) < radius + obj.radius) {
      return true;
    }
  }
  return false;
}

// --- Camera ---

function computeCamera() {
  const p = scene.player;
  const f = forwardVector(p.rotation);

  const playerCenter = [p.position[0], p.height / 2, p.position[2]];
  const cameraPos = [
    playerCenter[0] - f[0] * 30,
    20,
    playerCenter[2] - f[2] * 30,
  ];

  return { position: cameraPos, target: playerCenter };
}

// --- Rendering ---

function renderPlayer(viewProj, extra) {
  const p = scene.player;
  let world = m4.translate(m4.identity(), p.position[0], p.position[1], p.position[2]);
  world = m4.yRotate(world, p.rotation);
  drawMesh(playerMesh, world, viewProj, extra);
}

function renderTree(viewProj, extra) {
  let world = m4.translate(m4.identity(), tree.position[0], tree.position[1], tree.position[2]);
  drawMesh(tree.trunkMesh, world, viewProj, extra);
  world = m4.translate(m4.identity(), tree.position[0], 15, tree.position[2]);
  drawMesh(tree.canopyMesh, world, viewProj, extra);
}

function renderBarn(viewProj, extra) {
  let world = m4.translate(m4.identity(), barn.position[0], barn.position[1], barn.position[2]);
  drawMesh(barn.mesh, world, viewProj, extra);
}

function renderGround(viewProj, extra) {
  let world = m4.scale(m4.identity(), scene.ground.size, 1, scene.ground.size);
  drawMesh(groundMesh, world, viewProj, { ...extra, u_texture: groundTexture });
}

// --- Animation Loop ---

function animate() {
  updatePlayer();

  twgl.resizeCanvasToDisplaySize(gl.canvas);
  gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);

  gl.clearColor(0.529, 0.808, 0.922, 1.0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  const cam = computeCamera();
  const view = m4.inverse(m4.lookAt(cam.position, cam.target, [0, 1, 0]));
  const proj = m4.perspective(Math.PI / 3, gl.canvas.width / gl.canvas.height, 0.1, 1000);
  const viewProj = m4.multiply(proj, view);

  const camUniforms = { u_viewPosition: cam.position };

  renderGround(viewProj, camUniforms);
  renderTree(viewProj, camUniforms);
  renderBarn(viewProj, camUniforms);
  renderPlayer(viewProj, camUniforms);

  requestAnimationFrame(animate);
}

// --- Initialization ---

function main() {
  const canvas = document.querySelector("#canvas");
  gl = canvas.getContext("webgl2");
  if (!gl) { console.error("WebGL2 not supported"); return; }

  const attrs = ['a_position', 'a_color', 'a_normal'];
  const textureAttrs = ['a_position', 'a_color', 'a_normal', 'a_texcoord'];
  diffuseProg  = twgl.createProgramInfo(gl, [vertexShaderSource, diffuseFragShader],  attrs);
  specularProg = twgl.createProgramInfo(gl, [vertexShaderSource, specularFragShader], attrs);
  emissiveProg = twgl.createProgramInfo(gl, [vertexShaderSource, emissiveFragShader], attrs);
  textureProg = twgl.createProgramInfo(gl, [vertexShaderSource, textureFragShader], textureAttrs);

  groundTexture = loadTexture("https://threejs.org/examples/textures/terrain/grasslight-big.jpg");

  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);

  groundMesh      = createMesh(groundArrays,      textureProg);
  playerMesh      = createMesh(playerArrays,      emissiveProg);
  tree.trunkMesh  = createMesh(treeTrunkArrays,   diffuseProg);
  tree.canopyMesh = createMesh(treeCanopyArrays,  emissiveProg);
  barn.mesh       = createMesh(barnArrays,        specularProg);

  animate();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", main);
} else {
  main();
}
