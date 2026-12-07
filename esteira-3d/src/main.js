import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import mqtt from "mqtt";
import { beltLinkCount, beltPath, beltPinCount, colorPalette, partGroups, unitScale } from "./modelManifest.js";
import "./style.css";

export let esteiraRodando = false;

const $ = (id) => document.getElementById(id);
const host = $("scene");
const scene = new THREE.Scene();
scene.background = new THREE.Color("#141b27");
scene.fog = new THREE.Fog("#141b27", 7.5, 18);

const camera = new THREE.PerspectiveCamera(38, 1, 0.02, 100);
// View from the long side so the full belt and its outboard gearbox are visible.
camera.position.set(-1.0, 3.2, -3.6);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
host.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.46, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.minDistance = 2.6;
controls.maxDistance = 10;
controls.maxPolarAngle = Math.PI * 0.48;

scene.add(new THREE.HemisphereLight(0xe6eaff, 0x302c38, 2.2));
const keyLight = new THREE.DirectionalLight(0xfff5e8, 3.4);
keyLight.position.set(-3, 7, 6);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.left = -4;
keyLight.shadow.camera.right = 4;
keyLight.shadow.camera.top = 4;
keyLight.shadow.camera.bottom = -4;
keyLight.shadow.bias = -0.0003;
scene.add(keyLight);
const rim = new THREE.DirectionalLight(0x9369d5, 1.5);
rim.position.set(4, 3, -5);
scene.add(rim);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), new THREE.MeshStandardMaterial({ color: 0x19212e, roughness: 0.95 }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.48;
floor.receiveShadow = true;
scene.add(floor);
const grid = new THREE.GridHelper(10, 40, 0x343b4c, 0x252d3a);
grid.position.y = -0.475;
scene.add(grid);

// One CAD-space root preserves the original STL dimensions and assembly axes.
const cadModel = new THREE.Group();
cadModel.name = "Esteira STL (mm)";
scene.add(cadModel);
const roots = {
  structure: new THREE.Group(),
  gearbox: new THREE.Group(),
  transmission: new THREE.Group()
};
roots.structure.name = "Estrutura e suportes";
roots.gearbox.name = "Caixa de engrenagens";
roots.transmission.name = "Eixos, espaçadores e pinhões";
roots.structure.position.set(111.874, 33, -4);
roots.gearbox.position.set(40, 3.951, 0);
roots.transmission.position.set(111.874, 20, -4);
Object.values(roots).forEach((root) => cadModel.add(root));

const path = { ...beltPath };
const lineLength = path.rightX - path.leftX;
const loopLength = 2 * lineLength + 2 * Math.PI * path.radius;
const loader = new STLLoader();
const assets = new Map();
const loadedMeshes = [];
const movingLinks = [];
const movingPins = [];
const cargoItems = [];
const cargoColors = ["black", "red", "white"];
const cargoShapes = ["triangle", "square", "circle"];
let mqttClient = null;
let cargoCount = 0;
let beltDistance = 0;

const materials = {
  purple: new THREE.MeshStandardMaterial({ color: colorPalette.purple, roughness: 0.62, metalness: 0.04, flatShading: true }),
  graphite: new THREE.MeshStandardMaterial({ color: colorPalette.graphite, roughness: 0.55, metalness: 0.12, flatShading: true }),
  black: new THREE.MeshStandardMaterial({ color: colorPalette.black, roughness: 0.45, metalness: 0.02 }),
  red: new THREE.MeshStandardMaterial({ color: colorPalette.red, roughness: 0.45, metalness: 0.02 }),
  white: new THREE.MeshStandardMaterial({ color: colorPalette.white, roughness: 0.5, metalness: 0.02 })
};

function centerSTL(geometry) {
  geometry.computeBoundingBox();
  const center = geometry.boundingBox.getCenter(new THREE.Vector3());
  geometry.translate(-center.x, -center.y, -center.z);
  geometry.computeBoundingBox();
  geometry.computeVertexNormals();
  return geometry;
}

function loadAsset(file) {
  if (!assets.has(file)) {
    const url = `/models/${file.split("/").map(encodeURIComponent).join("/")}`;
    assets.set(file, loader.loadAsync(url).then(centerSTL).catch((error) => {
      throw new Error(`${file}: ${error.message}`);
    }));
  }
  return assets.get(file);
}

function addStl(group, descriptor, localOrigin) {
  return loadAsset(descriptor.file).then((geometry) => {
    const mesh = new THREE.Mesh(geometry, materials[descriptor.color]);
    mesh.name = descriptor.name || descriptor.file;
    const p = descriptor.center.map((value, axis) => value - localOrigin[axis]);
    mesh.position.set(...p);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const bounds = geometry.boundingBox;
    const size = bounds.getSize(new THREE.Vector3());
    const maxSide = Math.max(size.x, size.y, size.z);
    if (maxSide > 70) {
      const edgeGeometry = new THREE.EdgesGeometry(geometry, 28);
      const edgeMaterial = new THREE.LineBasicMaterial({ color: descriptor.color === "purple" ? 0x28193b : 0x08090c, transparent: true, opacity: 0.52 });
      const edges = new THREE.LineSegments(edgeGeometry, edgeMaterial);
      mesh.add(edges);
    }
    group.add(mesh);
    loadedMeshes.push(mesh);
    return mesh;
  });
}

function makePartObject(geometry, name, color, position, parent = cadModel) {
  const mesh = new THREE.Mesh(geometry, materials[color]);
  mesh.name = name;
  mesh.position.copy(position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function pointOnBeltUnreflected(distance) {
  let d = ((distance % loopLength) + loopLength) % loopLength;
  const arcLength = Math.PI * path.radius;
  if (d < lineLength) return new THREE.Vector3(path.leftX + d, path.centerY + path.radius, 0);
  d -= lineLength;
  if (d < arcLength) {
    const angle = Math.PI / 2 - d / path.radius;
    return new THREE.Vector3(path.rightX + path.radius * Math.cos(angle), path.centerY + path.radius * Math.sin(angle), 0);
  }
  d -= arcLength;
  if (d < lineLength) return new THREE.Vector3(path.rightX - d, path.centerY - path.radius, 0);
  d -= lineLength;
  const angle = -Math.PI / 2 - d / path.radius;
  return new THREE.Vector3(path.leftX + path.radius * Math.cos(angle), path.centerY + path.radius * Math.sin(angle), 0);
}

function pointOnBelt(distance) {
  const point = pointOnBeltUnreflected(distance);
  point.y = 2 * path.centerY - point.y;
  return point;
}

function placeOnTrack(mesh, distance) {
  const point = pointOnBelt(distance);
  const tangent = pointOnBelt(distance + 0.1).sub(point).normalize();
  mesh.position.copy(point);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), tangent);
}

async function createDriveBelt() {
  const flightGeometry = await loadAsset("conveyor_flight.stl");
  const pinGeometry = await loadAsset("conveyor_flight_pin.stl");
  const flightSpacing = loopLength / beltLinkCount;
  for (let i = 0; i < beltLinkCount; i += 1) {
    const flight = makePartObject(flightGeometry, `conveyor_flight #${i + 1}`, "graphite", new THREE.Vector3());
    movingLinks.push(flight);
    placeOnTrack(flight, i * flightSpacing);
  }
  const pinSpacing = loopLength / beltPinCount;
  for (let i = 0; i < beltPinCount; i += 1) {
    const pin = makePartObject(pinGeometry, `conveyor_flight_pin #${i + 1}`, "graphite", new THREE.Vector3());
    movingPins.push(pin);
    placeOnTrack(pin, i * pinSpacing + pinSpacing * 0.5);
  }
}

function alignGearboxByBox3(leftFrame, gearboxBody) {
  cadModel.updateMatrixWorld(true);
  const frameBounds = new THREE.Box3().setFromObject(leftFrame);
  const gearboxBounds = new THREE.Box3().setFromObject(gearboxBody);
  // The case sits outboard of the left frame, with its output face against the frame.
  gearboxBody.position.z += frameBounds.min.z - gearboxBounds.max.z;
  gearboxBody.userData.box3SideAligned = true;
  gearboxBody.updateMatrixWorld(true);
}

const CAMERA_X = 82;
const BELT_CENTER_Z = -4;
let cameraLedMat = null;
let cameraBeamMat = null;
let scanFlash = 0;

function createCameraRig() {
  const rig = new THREE.Group();
  rig.name = "Suporte e Câmera CAM-01";

  const beltTop = path.centerY - path.radius - 3.1; // -15.1 (topo físico da esteira em CAD)
  const postZ = 36;
  const topY = -86; // ~71mm acima da superfície da esteira (lembrando rotation.x = PI)
  const baseY = 38;

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x3b4758, roughness: 0.45, metalness: 0.65 });
  const darkBodyMat = new THREE.MeshStandardMaterial({ color: 0x151c26, roughness: 0.4, metalness: 0.35 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x00bbdb, roughness: 0.3, metalness: 0.2, emissive: 0x004c5c, emissiveIntensity: 0.4 });
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x0a0f18, roughness: 0.15, metalness: 0.9 });
  cameraLedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.6 });

  // Base de fixação na lateral da estrutura
  const clamp = new THREE.Mesh(new THREE.BoxGeometry(16, 14, 10), metalMat);
  clamp.position.set(CAMERA_X, baseY, postZ - 2);
  clamp.castShadow = true;
  rig.add(clamp);

  // Haste vertical do suporte em L
  const postHeight = baseY - topY;
  const post = new THREE.Mesh(new THREE.BoxGeometry(7, postHeight, 7), metalMat);
  post.position.set(CAMERA_X, (baseY + topY) / 2, postZ);
  post.castShadow = true;
  rig.add(post);

  // Braço horizontal projetado sobre o centro da esteira
  const armLength = postZ - BELT_CENTER_Z + 4;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(7, 7, armLength), metalMat);
  arm.position.set(CAMERA_X, topY, (postZ + BELT_CENTER_Z) / 2);
  arm.castShadow = true;
  rig.add(arm);

  // Corpo da câmera industrial CAM-01
  const body = new THREE.Mesh(new THREE.BoxGeometry(24, 14, 18), darkBodyMat);
  body.position.set(CAMERA_X, topY + 9, BELT_CENTER_Z);
  body.castShadow = true;
  rig.add(body);

  // Friso ciano no corpo da câmera
  const trim = new THREE.Mesh(new THREE.BoxGeometry(24.6, 2.2, 18.6), accentMat);
  trim.position.set(CAMERA_X, topY + 13.5, BELT_CENTER_Z);
  rig.add(trim);

  // Lente apontando para baixo (+Y em CAD)
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.2, 6, 24), lensMat);
  lens.position.set(CAMERA_X, topY + 18.5, BELT_CENTER_Z);
  rig.add(lens);

  // LED de status da câmera
  const led = new THREE.Mesh(new THREE.SphereGeometry(2.0, 12, 12), cameraLedMat);
  led.position.set(CAMERA_X - 8, topY + 9, BELT_CENTER_Z - 9.2);
  rig.add(led);

  // Pirâmide de leitura óptica (estreita na lente em -Y CAD, abrindo até a zona na esteira em +Y CAD)
  const coneHeight = beltTop - (topY + 21);
  cameraBeamMat = new THREE.MeshBasicMaterial({
    color: 0x00bbdb,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(16.5, 5.2, coneHeight, 4, 1, true), cameraBeamMat);
  cone.rotation.y = Math.PI / 4;
  cone.position.set(CAMERA_X, topY + 21 + coneHeight / 2, BELT_CENTER_Z);
  rig.add(cone);

  // Moldura sutil da zona de leitura sobre a esteira
  const zoneGeo = new THREE.RingGeometry(15, 16.8, 4);
  const zoneMat = new THREE.MeshBasicMaterial({
    color: 0x00bbdb,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const zone = new THREE.Mesh(zoneGeo, zoneMat);
  zone.rotation.x = Math.PI / 2;
  zone.rotation.z = Math.PI / 4;
  zone.position.set(CAMERA_X, beltTop - 0.6, BELT_CENTER_Z);
  rig.add(zone);

  cadModel.add(rig);
}

function triggerCameraFlash(isReject = false) {
  scanFlash = 1.0;
  if (cameraBeamMat) {
    cameraBeamMat.color.setHex(isReject ? 0xef4444 : 0x22c55e);
    cameraBeamMat.opacity = 0.42;
  }
}

function clearCargo() {
  for (const item of cargoItems) {
    cadModel.remove(item);
  }
  cargoItems.length = 0;
  cargoCount = 0;
}

async function buildConveyor() {
  const groups = [
    ["structure", roots.structure, [111.874, 33, -4]],
    ["gearbox", roots.gearbox, [40, 3.951, 0]],
    ["transmission", roots.transmission, [111.874, 20, -4]]
  ];
  const descriptors = groups.flatMap(([key, root, origin]) => partGroups[key].map((part) => addStl(root, part, origin)));
  const meshes = await Promise.all(descriptors);
  const leftFrame = meshes[0];
  alignGearboxByBox3(leftFrame, roots.gearbox);
  await createDriveBelt();
  createCameraRig();
  // Render at centimetre scale while retaining all STL measurements in millimetres.
  cadModel.scale.setScalar(unitScale);
  // The supplied frame STL is inverted relative to the installed assembly.
  // Rotate the CAD set so its notch is below the deck and reflect the track
  // path so the links' grooved faces meet the sprockets.
  cadModel.rotation.x = Math.PI;
  cadModel.position.set(-1.12, 0.84, 0);
  cadModel.updateMatrixWorld(true);
}

function setRunning(next) {
  esteiraRodando = Boolean(next);
  if (cameraLedMat) {
    const col = esteiraRodando ? 0x22c55e : 0xef4444;
    cameraLedMat.color.setHex(col);
    cameraLedMat.emissive.setHex(col);
  }
  if (cameraBeamMat && scanFlash <= 0.01) {
    cameraBeamMat.color.setHex(esteiraRodando ? 0x00bbdb : 0xef4444);
  }
}

function addCargo(options = {}) {
  const shape = cargoShapes.includes(options.shape) ? options.shape : cargoShapes[Math.floor(Math.random() * cargoShapes.length)];
  const fallbackColor = cargoColors[Math.floor(Math.random() * cargoColors.length)];
  const color = Number.isInteger(options.color) ? Object.keys(colorPalette).find((key) => colorPalette[key] === options.color) : options.color;
  const colorKey = cargoColors.includes(color) ? color : fallbackColor;
  const size = 13 + Math.random() * 4;
  let geometry;
  if (shape === "triangle") geometry = new THREE.CylinderGeometry(size * 0.65, size * 0.65, 8, 3, 1, false);
  else if (shape === "circle") geometry = new THREE.CylinderGeometry(size * 0.56, size * 0.56, 7, 32, 1, false);
  else geometry = new THREE.BoxGeometry(size, 8, size);
  const item = makePartObject(geometry, `${shape} ${colorKey}`, colorKey, new THREE.Vector3());
  const cargoHeight = shape === "circle" ? 7 : 8;
  const beltTop = path.centerY - path.radius - 3.1;
  item.position.set(
    Number.isFinite(options.x) ? options.x : CAMERA_X,
    beltTop - cargoHeight / 2 - 0.4,
    Number.isFinite(options.z) ? options.z : BELT_CENTER_Z
  );
  if (colorKey === "black") item.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), new THREE.LineBasicMaterial({ color: 0x777b83 })));
  if (options.defective) markItemDefective(item, geometry);
  item.userData.speed = 65;
  cargoItems.push(item);
  cargoCount = cargoItems.length;
  return item;
}

function markItemDefective(item, geometry) {
  item.userData.defective = true;
  if (geometry) {
    const haloMat = new THREE.LineBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.95 });
    const halo = new THREE.LineSegments(new THREE.EdgesGeometry(geometry), haloMat);
    halo.scale.setScalar(1.14);
    item.userData.defectHalo = halo;
    item.add(halo);
  }
}

function seedCargo() {
  const examples = [
    { shape: "triangle", color: "black", x: 54, z: -14 },
    { shape: "square", color: "red", x: 78, z: 12 },
    { shape: "circle", color: "white", x: 102, z: -10 },
    { shape: "triangle", color: "red", x: 126, z: 12 },
    { shape: "square", color: "black", x: 150, z: -13 },
    { shape: "circle", color: "white", x: 172, z: 11 }
  ];
  examples.forEach(addCargo);
}

function parseColor(input) {
  if (typeof input !== "string") return null;
  const value = input.trim().toLowerCase();
  if (cargoColors.includes(value)) return value;
  if (!/^#?[0-9a-f]{6}$/i.test(value)) return null;
  return Number.parseInt(value.replace("#", ""), 16);
}

const TOPIC_COMANDO = "linha/esteira/comando";
const TOPIC_INSPECAO = "linha/inspecao";
const TOPIC_VISAO = "linha/visao";
const NAO_CONFORME_VALS = new Set(["nao_conforme", "naoconforme", "reprovado", "defeito", "nok", "0", "false"]);
const CONFORME_VALS = new Set(["conforme", "aprovado", "ok", "1", "true"]);

function normalizeText(text) {
  return String(text || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\s-]+/g, "_");
}

function parseVisionPiece(raw, data) {
  let tag = "";
  if (data && typeof data === "object") {
    tag = data.class || data.classe || data.tag || data.label || data.peca || "";
  } else {
    tag = raw;
  }
  const clean = String(tag || "")
    .replace(/["'{}]/g, "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\s_]+/g, "-");
  const [color, shape] = clean.split("-");
  if (cargoColors.includes(color) && cargoShapes.includes(shape)) {
    return { color, shape };
  }
  return null;
}

function handleMqttMessage(topic, payloadBuffer) {
  const raw = payloadBuffer.toString().trim();
  let data;
  try { data = JSON.parse(raw); } catch { data = raw; }

  if (topic === TOPIC_COMANDO) {
    const cmd = (typeof data === "string" ? data : String(data?.action || data?.command || "")).trim().toUpperCase();
    if (["LIGAR", "START", "RUN", "ON", "INICIAR"].includes(cmd)) setRunning(true);
    else if (["PARAR", "STOP", "OFF", "DESLIGAR"].includes(cmd)) setRunning(false);
    return;
  }

  if (topic === TOPIC_VISAO) {
    const piece = parseVisionPiece(raw, data);
    if (piece) {
      addCargo({ shape: piece.shape, color: piece.color, x: CAMERA_X, z: BELT_CENTER_Z });
      triggerCameraFlash(false);
    }
    return;
  }

  if (topic === TOPIC_INSPECAO) {
    const statusRaw = (data && typeof data === "object")
      ? (data.status || data.resultado || data.classe || data.estado || "")
      : raw;
    const norm = normalizeText(statusRaw);
    if (NAO_CONFORME_VALS.has(norm)) {
      addCargo({ shape: "square", color: "red", x: CAMERA_X, z: BELT_CENTER_Z, defective: true });
      triggerCameraFlash(true);
      setRunning(false);
    } else if (CONFORME_VALS.has(norm)) {
      addCargo({ shape: "circle", color: "white", x: CAMERA_X, z: BELT_CENTER_Z });
      triggerCameraFlash(false);
    }
    return;
  }

  const action = typeof data === "string" ? data.toLowerCase() : String(data && typeof data === "object" ? data.action || data.command || "" : "").toLowerCase();
  if (["start", "run", "on", "ligar", "iniciar"].includes(action)) setRunning(true);
  if (["stop", "off", "parar", "desligar"].includes(action)) setRunning(false);
  const type = data && typeof data === "object" ? String(data.type || data.action || "").toLowerCase() : String(data).toLowerCase();
  if (["box", "caixa", "piece", "peça"].includes(type) || topic.toLowerCase().endsWith("/box")) {
    addCargo({ shape: data && typeof data === "object" ? data.shape : undefined, color: parseColor(data && typeof data === "object" ? data.color : undefined) });
  }
}

function connectMqtt(url, topic) {
  if (mqttClient) {
    mqttClient.end(true);
    mqttClient = null;
  }
  try {
    mqttClient = mqtt.connect(url, { reconnectPeriod: 2500, connectTimeout: 10000, clean: true });
    mqttClient.on("connect", () => {
      mqttClient?.subscribe(topic, { qos: 0 });
    });
    mqttClient.on("message", handleMqttMessage);
    mqttClient.on("error", () => {});
  } catch {}
}

function resize() {
  const width = host.clientWidth;
  const height = host.clientHeight;
  if (!width || !height) return;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}

const resizeObserver = new ResizeObserver(resize);
resizeObserver.observe(host);
window.addEventListener("resize", resize);
resize();

const CAMERA_PRESETS = {
  geral: { pos: new THREE.Vector3(-1.0, 3.2, -3.6), target: new THREE.Vector3(0, 0.46, 0) },
  cam01: { pos: new THREE.Vector3(0.25, 1.75, -1.55), target: new THREE.Vector3(0.25, 0.55, 0) },
  topo: { pos: new THREE.Vector3(0.0, 4.35, -0.15), target: new THREE.Vector3(0, 0.4, 0) }
};
let camTransition = null;

function applyCameraPreset(name) {
  const preset = CAMERA_PRESETS[name] || CAMERA_PRESETS.geral;
  camTransition = { pos: preset.pos.clone(), target: preset.target.clone() };
  document.querySelectorAll(".cam-preset-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.cam === name);
  });
}

document.querySelectorAll(".cam-preset-btn").forEach((btn) => {
  btn.addEventListener("click", () => applyCameraPreset(btn.dataset.cam));
});

$("reset-view").addEventListener("click", () => applyCameraPreset("geral"));

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  if (esteiraRodando) {
    beltDistance = (beltDistance + 65 * delta) % loopLength;
    const flightSpacing = loopLength / movingLinks.length;
    const pinSpacing = loopLength / movingPins.length;
    movingLinks.forEach((mesh, i) => placeOnTrack(mesh, i * flightSpacing + beltDistance));
    movingPins.forEach((mesh, i) => placeOnTrack(mesh, i * pinSpacing + pinSpacing * 0.5 + beltDistance));
    for (let i = cargoItems.length - 1; i >= 0; i -= 1) {
      const item = cargoItems[i];
      item.position.x += item.userData.speed * delta;
      if (item.position.x > path.rightX + 4) {
        cadModel.remove(item);
        cargoItems.splice(i, 1);
        cargoCount = cargoItems.length;
      }
    }
  }
  if (scanFlash > 0 && cameraBeamMat) {
    scanFlash = Math.max(0, scanFlash - delta * 2.2);
    cameraBeamMat.opacity = 0.14 + scanFlash * 0.34;
    if (scanFlash === 0) {
      cameraBeamMat.color.setHex(esteiraRodando ? 0x00bbdb : 0xef4444);
    }
  } else if (cameraBeamMat && esteiraRodando) {
    cameraBeamMat.opacity = 0.12 + Math.sin(clock.elapsedTime * 4.5) * 0.04;
  }
  const pulse = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 7.5);
  for (const item of cargoItems) {
    if (item.userData.defective && item.userData.defectHalo) {
      item.userData.defectHalo.material.color.setHex(pulse > 0.5 ? 0xff4d4d : 0xdc2626);
      item.userData.defectHalo.material.opacity = 0.45 + pulse * 0.55;
      item.userData.defectHalo.scale.setScalar(1.10 + pulse * 0.08);
    }
  }
  if (camTransition) {
    const t = Math.min(1, delta * 6.5);
    camera.position.lerp(camTransition.pos, t);
    controls.target.lerp(camTransition.target, t);
    if (camera.position.distanceTo(camTransition.pos) < 0.02 && controls.target.distanceTo(camTransition.target) < 0.02) {
      camera.position.copy(camTransition.pos);
      controls.target.copy(camTransition.target);
      camTransition = null;
    }
  }
  controls.update();
  renderer.render(scene, camera);
}

window.addEventListener("message", (event) => {
  if (!event.data || typeof event.data !== "object") return;
  if (event.data.type === "CLEAR_PIECES") {
    clearCargo();
  } else if (event.data.type === "SET_RUNNING") {
    setRunning(Boolean(event.data.running));
  } else if (event.data.type === "INSPECTION_RESULT") {
    const isReject = Boolean(event.data.isReject);
    triggerCameraFlash(isReject);
    if (isReject && cargoItems.length > 0) {
      const last = cargoItems[cargoItems.length - 1];
      if (!last.userData.defective) {
        markItemDefective(last, last.geometry);
      }
    }
  }
});

const defaultHost = window.location.hostname || "localhost";
connectMqtt(`ws://${defaultHost}:9001`, "linha/#");

buildConveyor().catch((error) => {
  console.error("Não foi possível carregar a montagem STL:", error);
});
animate();
