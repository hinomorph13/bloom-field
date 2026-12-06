const tg = window.Telegram?.WebApp;
if (tg) {
    tg.ready();
    tg.expand();
    if (tg.setHeaderColor) try { tg.setHeaderColor('#1e3a5f'); } catch (e) {}
    if (tg.setBackgroundColor) try { tg.setBackgroundColor('#0f172a'); } catch (e) {}
}

const urlParams = new URLSearchParams(window.location.search);
const currentUser = tg?.initDataUnsafe?.user;
const ownerId = urlParams.get("owner") || currentUser?.id || 12345;
const senderName = currentUser?.first_name || "Добрый друг";
const isMyField = String(ownerId) === String(currentUser?.id);

const container = document.getElementById("canvas-container");
const scene = new THREE.Scene();

// Атмосферная дымка для мягкого слияния острова с горизонтом
const fogColor = new THREE.Color(0x1b2b44);
scene.fog = new THREE.FogExp2(fogColor, 0.042);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, 3.1, 8.6);
camera.lookAt(0, 0.65, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
container.appendChild(renderer.domElement);

// Естественное освещение (небо + отражение от травы)
const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3f6212, 0.95);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffedd5, 1.5);
sunLight.position.set(6, 10, 5);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 1024;
sunLight.shadow.mapSize.height = 1024;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

// Тёплое солнце и ореол на горизонте
const sunGroup = new THREE.Group();
const sunCore = new THREE.Mesh(
    new THREE.SphereGeometry(1.1, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.9, fog: false })
);
const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(2.1, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.22, fog: false })
);
sunGroup.add(sunCore, sunHalo);
sunGroup.position.set(4.5, 3.8, -14);
scene.add(sunGroup);

// Пушистые 3D-облака в небе
const clouds = new Array();
const cloudMat = new THREE.MeshLambertMaterial({
    color: 0xf8fafc, transparent: true, opacity: 0.82, fog: true
});

function spawnCloud(x, y, z, scale) {
    const cg = new THREE.Group();
    const puffs = new Array(
        { x: 0, y: 0, z: 0, r: 0.85 },
        { x: -0.75, y: -0.15, z: 0.1, r: 0.62 },
        { x: 0.8, y: -0.1, z: -0.05, r: 0.68 },
        { x: 0.25, y: 0.35, z: 0.1, r: 0.58 },
        { x: -0.35, y: 0.28, z: -0.1, r: 0.52 }
    );
    puffs.forEach(p => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(p.r, 14, 12), cloudMat);
        m.position.set(p.x, p.y, p.z);
        m.scale.set(1.2, 0.72, 0.9);
        cg.add(m);
    });
    cg.position.set(x, y, z);
    cg.scale.setScalar(scale);
    scene.add(cg);
    clouds.push({ mesh: cg, speed: 0.004 + Math.random() * 0.004 });
}

spawnCloud(-5.5, 4.4, -10, 1.25);
spawnCloud(1.5, 5.1, -12, 1.45);
spawnCloud(6.2, 3.9, -9, 1.1);
spawnCloud(-2.2, 3.6, -7.5, 0.85);

// Группа природного холма-острова
const islandGroup = new THREE.Group();
scene.add(islandGroup);

// Функция высоты рельефа холма (плавный природный склон)
function getHillHeight(x, z) {
    const r = Math.hypot(x, z);
    if (r > 4.2) return -1.5;
    return Math.cos((r / 4.2) * (Math.PI / 2)) * 0.68 + Math.sin(x * 1.1) * Math.cos(z * 1.1) * 0.08;
}

// Земляная основа холма
const earthGeo = new THREE.CylinderGeometry(4.05, 1.4, 2.2, 48);
const earthMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.95, metalness: 0.0 });
const earthMesh = new THREE.Mesh(earthGeo, earthMat);
earthMesh.position.y = -1.1;
islandGroup.add(earthMesh);

// Верхний органический слой почвы/дерна с рельефом
const topGeo = new THREE.SphereGeometry(4.2, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.42);
const posAttr = topGeo.attributes.position;
for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const flatY = getHillHeight(vx, vz);
    posAttr.setY(i, vy > 0 ? flatY : vy * 0.35);
}
topGeo.computeVertexNormals();

const grassMat = new THREE.MeshStandardMaterial({
    color: 0x4d7c0f, roughness: 0.9, metalness: 0.0
});
const grassMesh = new THREE.Mesh(topGeo, grassMat);
grassMesh.receiveShadow = true;
islandGroup.add(grassMesh);

// Живая 3D-трава по всему холму (650 травинок через InstancedMesh)
const bladeCount = 650;
const bladeGeo = new THREE.ConeGeometry(0.032, 0.28, 4);
bladeGeo.translate(0, 0.14, 0);
const bladeMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.85 });
const grassBlades = new THREE.InstancedMesh(bladeGeo, bladeMat, bladeCount);
const dummy = new THREE.Object3D();
const bladeData = new Array();

for (let i = 0; i < bladeCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const rad = Math.sqrt(Math.random()) * 3.75;
    const bx = Math.cos(a) * rad;
    const bz = Math.sin(a) * rad;
    const by = getHillHeight(bx, bz) - 0.02;
    const sc = 0.65 + Math.random() * 0.85;
    const ry = Math.random() * Math.PI * 2;
    const tilt = (Math.random() - 0.5) * 0.35;

    dummy.position.set(bx, by, bz);
    dummy.rotation.set(tilt, ry, tilt);
    dummy.scale.set(1, sc, 1);
    dummy.updateMatrix();
    grassBlades.setMatrixAt(i, dummy.matrix);

    const tone = new THREE.Color().setHSL(0.24 + (Math.random() - 0.5) * 0.05, 0.65, 0.32 + Math.random() * 0.14);
    grassBlades.setColorAt(i, tone);
    bladeData.push({ x: bx, y: by, z: bz, sc, ry, tilt, phase: Math.random() * 6.28 });
}
grassBlades.instanceMatrix.needsUpdate = true;
if (grassBlades.instanceColor) grassBlades.instanceColor.needsUpdate = true;
islandGroup.add(grassBlades);

// Мягкий природный маркер места посадки (светлячок-ореол в траве)
const spotMarker = new THREE.Mesh(
    new THREE.RingGeometry(0.16, 0.24, 32),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
);
spotMarker.rotation.x = -Math.PI / 2;
spotMarker.position.set(0, getHillHeight(0, 0.5) + 0.03, 0.5);
islandGroup.add(spotMarker);

let selectedPos = new THREE.Vector3(0, getHillHeight(0, 0.5), 0.5);
let flowerObjects = new Array();
let butterflies = new Array();
let fallingItems = new Array();

// Вращение пальцем/мышкой + выбор места/цветка
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let isDragging = false;
let prevX = 0;
let downX = 0;
let userRotY = 0;

container.addEventListener("pointerdown", (e) => {
    isDragging = true;
    prevX = e.clientX;
    downX = e.clientX;
});

window.addEventListener("pointermove", (e) => {
    if (!isDragging) return;
    const dx = e.clientX - prevX;
    prevX = e.clientX;
    userRotY += dx * 0.007;
});

window.addEventListener("pointerup", (e) => {
    if (!isDragging) return;
    isDragging = false;
    if (Math.abs(e.clientX - downX) > 6) return;

    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    const hitFlowers = raycaster.intersectObjects(flowerObjects, true);
    if (hitFlowers.length > 0) {
        let obj = hitFlowers.at(0).object;
        while (obj && !obj.userData?.flowerData) obj = obj.parent;
        if (obj?.userData?.flowerData) {
            const f = obj.userData.flowerData;
            const card = document.getElementById("note-card");
            card.innerText = `«${f.message}» — ${f.sender_name}`;
            card.classList.add("active-msg");
            obj.userData.bounce = 1.0;
            tg?.HapticFeedback?.impactOccurred("light");
            return;
        }
    }

    const hitGrass = raycaster.intersectObject(grassMesh);
    if (hitGrass.length > 0) {
        const pt = islandGroup.worldToLocal(hitGrass.at(0).point.clone());
        if (Math.hypot(pt.x, pt.z) <= 3.3) {
            const h = getHillHeight(pt.x, pt.z);
            selectedPos.set(pt.x, h, pt.z);
            spotMarker.position.set(pt.x, h + 0.03, pt.z);
            tg?.HapticFeedback?.selectionChanged();
        }
    }
});

// Естественные полевые цветы (изогнутый стебель, чашечка, нежные лепестки)
function create3DFlower(flowerData, idx, pos) {
    const group = new THREE.Group();
    group.position.copy(pos);
    group.userData = { flowerData, phase: idx * 1.7, bounce: 0 };

    const palettes = new Array(
        { petal: 0xfffbeb, center: 0xf59e0b, type: 'daisy' },     // Полевая ромашка
        { petal: 0xf43f5e, center: 0x1e1b4b, type: 'poppy' },     // Лесной мак
        { petal: 0x60a5fa, center: 0xfef08a, type: 'bluebell' },  // Колокольчик
        { petal: 0xfbbf24, center: 0x78350f, type: 'buttercup' }, // Лютик
        { petal: 0xe879f9, center: 0xfef9c3, type: 'cosmos' }     // Космея
    );
    const col = palettes.at(idx % palettes.length);
    const isTall = flowerData.message.length >= 25;
    const stemH = isTall ? 1.15 : 0.85;
    const bendX = (Math.sin(idx * 2.1) * 0.14);
    const bendZ = (Math.cos(idx * 1.7) * 0.14);

    // Изогнутый живой стебель (TubeGeometry)
    const curve = new THREE.CatmullRomCurve3(new Array(
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(bendX * 0.5, stemH * 0.5, bendZ * 0.5),
        new THREE.Vector3(bendX, stemH, bendZ)
    ));
    const stemGeo = new THREE.TubeGeometry(curve, 12, 0.024, 8, false);
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.85 });
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.castShadow = true;
    group.add(stem);

    // Вытянутые природные листья у основания и на стебле
    const leafGeo = new THREE.SphereGeometry(0.18, 10, 8);
leafGeo.scale(0.45, 0.12, 1.8);
const leafMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.8, side: THREE.DoubleSide });
for (let l = 0; l < 3; l++) {
const leaf = new THREE.Mesh(leafGeo, leafMat);
const la = (l / 3) * Math.PI * 2 + idx;
const lh = 0.15 + l * 0.18;
leaf.position.set(Math.cos(la) * 0.12 + bendX * 0.3, lh, Math.sin(la) * 0.12 + bendZ * 0.3);
leaf.rotation.set(0.45, -la, 0);
group.add(leaf);
}
// Головка цветка слегка наклонена к солнцу
const head = new THREE.Group();
head.position.set(bendX, stemH, bendZ);
head.rotation.set(0.32, idx * 0.8, bendX * 0.5);
// Зелёное цветоложе под лепестками
const calyx = new THREE.Mesh(
new THREE.ConeGeometry(0.09, 0.12, 10),
stemMat
);
calyx.rotation.x = Math.PI;
calyx.position.y = -0.05;
head.add(calyx);
// Сердцевина с тычинками
const centerMesh = new THREE.Mesh(
new THREE.SphereGeometry(0.11, 14, 12),
new THREE.MeshStandardMaterial({ color: col.center, roughness: 0.9 })
);
centerMesh.scale.set(1, 0.65, 1);
head.add(centerMesh);
// Нежные приподнятые лепестки (чашечкой)
const petalCount = col.type === 'daisy' ? 9 : 6;
const petalGeo = new THREE.SphereGeometry(0.14, 12, 10);
petalGeo.scale(0.65, 0.15, 1.55);
const petalMat = new THREE.MeshStandardMaterial({
color: col.petal, roughness: 0.72, metalness: 0.0, side: THREE.DoubleSide
});
for (let i = 0; i < petalCount; i++) {
const angle = (i / petalCount) * Math.PI * 2;
const pPivot = new THREE.Group();
pPivot.rotation.y = angle;
const petal = new THREE.Mesh(petalGeo, petalMat);
petal.position.set(0, 0.03, 0.18);
petal.rotation.x = -0.28; // Лепестки слегка приподняты вверх, как у живого цветка
petal.castShadow = true;
pPivot.add(petal);
head.add(pPivot);
}
group.add(head);
group.scale.set(0.01, 0.01, 0.01);
islandGroup.add(group);
flowerObjects.push(group);
}
// Бабочки
function spawnButterfly(idx) {
const bf = new THREE.Group();
const wingMat = new THREE.MeshStandardMaterial({
color: idx % 2 === 0 ? 0xfef08a : 0xfb923c,
roughness: 0.6,
side: THREE.DoubleSide
});
const wingGeo = new THREE.CircleGeometry(0.12, 12);
wingGeo.scale(1.2, 0.85, 1);
const leftWing = new THREE.Mesh(wingGeo, wingMat);
leftWing.position.x = -0.09;
const rightWing = new THREE.Mesh(wingGeo, wingMat);
rightWing.position.x = 0.09;
bf.add(leftWing, rightWing);
bf.userData = { leftWing, rightWing, angle: idx * 2.5, radius: 1.5 + idx * 0.6, height: 1.35 + idx * 0.25 };
islandGroup.add(bf);
butterflies.push(bf);
}
function play3DPlantingAnimation() {
const seed = new THREE.Mesh(
new THREE.SphereGeometry(0.08, 10, 10),
new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 })
);
seed.scale.set(0.75, 1.35, 0.75);
seed.position.set(selectedPos.x, 3.0, selectedPos.z);
islandGroup.add(seed);
fallingItems.push({ mesh: seed, vy: -0.085, targetY: selectedPos.y });
for (let i = 0; i < 8; i++) {
const drop = new THREE.Mesh(
new THREE.SphereGeometry(0.04, 8, 8),
new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.8 })
);
drop.position.set(
selectedPos.x + (Math.random() - 0.5) * 1.2,
2.4 + Math.random() * 1.2,
selectedPos.z + (Math.random() - 0.5) * 1.2
);
islandGroup.add(drop);
fallingItems.push({ mesh: drop, vy: -0.065 - Math.random() * 0.03, targetY: selectedPos.y });
}
}
// Смена времени суток: от мягких сумерек к ясному утреннему небу
function updateAtmosphere(count) {
const progress = Math.min(count / 6, 1);
const grassPalette = new Array(0x57534e, 0x4d7c0f, 0x4d7c0f, 0x3f6212, 0x4d7c0f, 0x65a30d, 0x65a30d);
grassMat.color.setHex(grassPalette.at(Math.min(count, 6)));
if (count >= 4) {
fogColor.setHex(0x60a5fa);
hemiLight.color.setHex(0xf0f9ff);
sunGroup.position.y = 4.6;
} else if (count > 0) {
fogColor.setHex(0x2d4a77);
hemiLight.color.setHex(0xe0f2fe);
sunGroup.position.y = 2.6 + progress * 2.0;
} else {
fogColor.setHex(0x1b2b44);
sunGroup.position.y = 1.8;
}
scene.fog.color.copy(fogColor);
document.body.classList.toggle("daylight", count >= 4);
}
async function loadField() {
const res = await fetch(/api/field/${ownerId});
const data = await res.json();
flowerObjects.forEach(obj => islandGroup.remove(obj));
flowerObjects = new Array();
butterflies.forEach(bf => islandGroup.remove(bf));
butterflies = new Array();
const count = data.flowers ? data.flowers.length : 0;
updateAtmosphere(count);
const titleEl = document.getElementById("title");
const subEl = document.getElementById("subtitle");
if (count === 0) {
titleEl.innerText = isMyField ? "Поле ждёт рассвета" : "Земля друга ждёт тепла";
subEl.innerText = "Коснись поляны на горизонте и посади первое семечко";
} else {
titleEl.innerText = count < 6 ? "Рассвет начинается (" + count + "/6)" : (isMyField ? "Твой сад полон света!" : "Сад друга расцвёл!");
subEl.innerText = "Живых ростков на поляне: " + count;
data.flowers.forEach((f, idx) => {
const angle = idx * 2.39996;
const radius = Math.min(2.8, 0.65 + Math.sqrt(idx) * 0.65);
const fx = Math.cos(angle) * radius;
const fz = Math.sin(angle) * radius;
const fy = getHillHeight(fx, fz);
create3DFlower(f, idx, new THREE.Vector3(fx, fy, fz));
});
if (count >= 3) {
const bfCount = count >= 6 ? 2 : 1;
for (let i = 0; i < bfCount; i++) spawnButterfly(i);
}
}
}
async function plantSeed() {
const msgInput = document.getElementById("msg");
const btn = document.getElementById("water-btn");
const text = msgInput.value.trim();
if (!text) return msgInput.focus();
btn.disabled = true;
btn.innerText = "Сажаем...";
play3DPlantingAnimation();
const res = await fetch("/api/water", {
method: "POST",
headers: { "Content-Type": "application/json" },
body: JSON.stringify({ owner_id: Number(ownerId), sender_name: senderName, message: text })
});
if (res.ok) {
msgInput.value = "";
tg?.HapticFeedback?.notificationOccurred("success");
setTimeout(() => loadField(), 600);
}
btn.disabled = false;
btn.innerText = "🌱 Посадить семя";
}
function shareField() {
const bot = "yourwarmthofheartbot";
const link = new Array("https:/", "t.me", bot + "?start=field_" + ownerId).join("/");
const text = "Мне сейчас пригодится немного тепла. Посади семечко добрых слов на моём поле 🌱";
const url = new Array("https:/", "t.me", "share", "url?url=" + encodeURIComponent(link) + "&text=" + encodeURIComponent(text)).join("/");
if (tg?.openTelegramLink) tg.openTelegramLink(url);
else window.open(url, "_blank");
}
document.getElementById("water-btn").addEventListener("click", plantSeed);
document.getElementById("share-btn").addEventListener("click", shareField);
const clock = new THREE.Clock();
function animate() {
requestAnimationFrame(animate);
const t = clock.getElapsedTime();
// Плавный дрейф облаков по небу
clouds.forEach((c) => {
c.mesh.position.x += c.speed;
if (c.mesh.position.x > 11) c.mesh.position.x = -11;
});
// Лёгкий ветер колышет травинки на холме
for (let i = 0; i < bladeCount; i++) {
const b = bladeData.at(i);
const wind = Math.sin(t * 2.2 + b.phase + b.x * 0.7) * 0.14;
dummy.position.set(b.x, b.y, b.z);
dummy.rotation.set(b.tilt + wind, b.ry, b.tilt + wind * 0.5);
dummy.scale.set(1, b.sc, 1);
dummy.updateMatrix();
grassBlades.setMatrixAt(i, dummy.matrix);
}
grassBlades.instanceMatrix.needsUpdate = true;
islandGroup.rotation.y = userRotY + Math.sin(t * 0.25) * 0.08;
spotMarker.scale.setScalar(1 + Math.sin(t * 3.5) * 0.1);
flowerObjects.forEach((fl) => {
const s = fl.scale.x;
if (s < 1) {
const next = Math.min(1, s + 0.04);
fl.scale.set(next, next, next);
}
fl.rotation.z = Math.sin(t * 1.9 + fl.userData.phase) * 0.065;
fl.rotation.x = Math.cos(t * 1.5 + fl.userData.phase) * 0.03;
if (fl.userData.bounce > 0) {
fl.userData.bounce = Math.max(0, fl.userData.bounce - 0.05);
const b = 1 + Math.sin(fl.userData.bounce * Math.PI) * 0.24;
fl.scale.set(b, b, b);
}
});
butterflies.forEach((bf) => {
bf.userData.angle += 0.015;
const a = bf.userData.angle;
const r = bf.userData.radius;
bf.position.set(
Math.cos(a) * r,
bf.userData.height + Math.sin(t * 2.8 + a) * 0.2,
Math.sin(a) * r
);
bf.rotation.y = -a;
const flap = Math.sin(t * 16) * 0.65;
bf.userData.leftWing.rotation.z = flap;
bf.userData.rightWing.rotation.z = -flap;
});
for (let i = fallingItems.length - 1; i >= 0; i--) {
const item = fallingItems.at(i);
item.mesh.position.y += item.vy;
if (item.mesh.position.y <= item.targetY) {
islandGroup.remove(item.mesh);
fallingItems.splice(i, 1);
}
}
renderer.render(scene, camera);
}
window.addEventListener("resize", () => {
camera.aspect = window.innerWidth / window.innerHeight;
camera.updateProjectionMatrix();
renderer.setSize(window.innerWidth, window.innerHeight);
});
animate();
loadField();
