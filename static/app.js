const tg = window.Telegram?.WebApp;
if (tg) {
    tg.ready();
    tg.expand();
    if (tg.setHeaderColor) try { tg.setHeaderColor('#0d1224'); } catch (e) {}
    if (tg.setBackgroundColor) try { tg.setBackgroundColor('#070a14'); } catch (e) {}
}

const urlParams = new URLSearchParams(window.location.search);
const currentUser = tg?.initDataUnsafe?.user;
const ownerId = urlParams.get("owner") || currentUser?.id || 12345;
const senderName = currentUser?.first_name || "Добрый друг";
const isMyField = String(ownerId) === String(currentUser?.id);

// --- НАСТРОЙКА 3D СЦЕНЫ (THREE.JS) ---
const container = document.getElementById("canvas-container");
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 4.6, 8.2);
camera.lookAt(0, 0.4, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

// Освещение
const ambientLight = new THREE.AmbientLight(0x8ba4f9, 0.75);
scene.add(ambientLight);

const sunLight = new THREE.DirectionalLight(0xfff3c4, 1.35);
sunLight.position.set(4, 8, 5);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 1024;
sunLight.shadow.mapSize.height = 1024;
scene.add(sunLight);

const rimLight = new THREE.PointLight(0x38bdf8, 1.2, 15);
rimLight.position.set(-4, 3, -4);
scene.add(rimLight);

// 3D Солнце на фоне
const sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.9, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0 })
);
sunMesh.position.set(3.2, 2.2, -5.5);
scene.add(sunMesh);

// Группа всего 3D-острова (для плавного покачивания)
const islandGroup = new THREE.Group();
scene.add(islandGroup);

// Земля (нижняя конусная полусфера)
const earthGeo = new THREE.CylinderGeometry(3.2, 1.2, 2.2, 36);
const earthMat = new THREE.MeshStandardMaterial({
    color: 0x3e2723, roughness: 0.9, metalness: 0.05
});
const earthMesh = new THREE.Mesh(earthGeo, earthMat);
earthMesh.position.y = -1.15;
earthMesh.receiveShadow = true;
islandGroup.add(earthMesh);

// Травяная поляна сверху (интерактивная поверхность)
const grassGeo = new THREE.CylinderGeometry(3.25, 3.25, 0.28, 36);
const grassMat = new THREE.MeshStandardMaterial({
    color: 0x6d594a, roughness: 0.75, metalness: 0.05
});
const grassMesh = new THREE.Mesh(grassGeo, grassMat);
grassMesh.position.y = 0;
grassMesh.receiveShadow = true;
islandGroup.add(grassMesh);

// Светящееся кольцо-лунка для выбора места посадки
const markerGeo = new THREE.RingGeometry(0.18, 0.27, 28);
const markerMat = new THREE.MeshBasicMaterial({
    color: 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.85
});
const spotMarker = new THREE.Mesh(markerGeo, markerMat);
spotMarker.rotation.x = -Math.PI / 2;
spotMarker.position.set(0, 0.155, 0.4);
islandGroup.add(spotMarker);

let selectedPos = new THREE.Vector3(0, 0.14, 0.4);
let flowerObjects = [];
let butterflies = [];
let fallingItems = [];

// Raycaster для кликов по 3D-поляне и цветам
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

container.addEventListener("pointerdown", (e) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    // 1. Проверяем клик по уже выросшему 3D-цветку
    const hitFlowers = raycaster.intersectObjects(flowerObjects, true);
    if (hitFlowers.length > 0) {
        let obj = hitFlowers[0].object;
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

    // 2. Проверяем клик по 3D-поляне для выбора лунки
    const hitGrass = raycaster.intersectObject(grassMesh);
    if (hitGrass.length > 0) {
        const pt = islandGroup.worldToLocal(hitGrass[0].point.clone());
        const dist = Math.hypot(pt.x, pt.z);
        if (dist <= 2.75) {
            selectedPos.set(pt.x, 0.14, pt.z);
            spotMarker.position.set(pt.x, 0.155, pt.z);
            tg?.HapticFeedback?.selectionChanged();
        }
    }
});

// Создание объёмного 3D-цветка
function create3DFlower(flowerData, idx, pos) {
    const group = new THREE.Group();
    group.position.copy(pos);
    group.userData = { flowerData, phase: idx * 1.3, bounce: 0, targetScale: 1 };

    const palettes = [
        { petal: 0xff6b8b, center: 0xfef08a },
        { petal: 0x38bdf8, center: 0xfde047 },
        { petal: 0xc084fc, center: 0xfef08a },
        { petal: 0xfbbf24, center: 0xf97316 },
        { petal: 0x34d399, center: 0xfef9c3 }
    ];
    const col = palettes[idx % palettes.length];
    const isTall = flowerData.message.length >= 25;
    const stemH = isTall ? 1.15 : 0.8;

    // Холмик земли
    const mound = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0x2b1911, roughness: 1 })
    );
    group.add(mound);

    // Стебель
    const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.05, stemH, 10),
        new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.5 })
    );
    stem.position.y = stemH / 2;
    stem.castShadow = true;
    group.add(stem);

    // Два объёмных листика
    const leafGeo = new THREE.SphereGeometry(0.16, 12, 8);
    leafGeo.scale(1.6, 0.3, 0.8);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.4 });

    const leaf1 = new THREE.Mesh(leafGeo, leafMat);
    leaf1.position.set(0.15, stemH * 0.45, 0);
    leaf1.rotation.z = 0.45;
    group.add(leaf1);

    const leaf2 = new THREE.Mesh(leafGeo, leafMat);
    leaf2.position.set(-0.15, stemH * 0.62, 0.05);
    leaf2.rotation.z = -0.45;
    group.add(leaf2);

    // Головка цветка (бутон + лепестки)
    const head = new THREE.Group();
    head.position.y = stemH;
    head.rotation.x = 0.35;

    const centerMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 16, 16),
        new THREE.MeshStandardMaterial({ color: col.center, emissive: col.center, emissiveIntensity: 0.25, roughness: 0.3 })
    );
    head.add(centerMesh);

    const petalCount = isTall ? 6 : 5;
    const petalGeo = new THREE.SphereGeometry(0.15, 14, 12);
    petalGeo.scale(1.1, 0.4, 1.4);
    const petalMat = new THREE.MeshStandardMaterial({
        color: col.petal, emissive: col.petal, emissiveIntensity: 0.15, roughness: 0.35
    });

    for (let i = 0; i < petalCount; i++) {
        const angle = (i / petalCount) * Math.PI * 2;
        const petal = new THREE.Mesh(petalGeo, petalMat);
        petal.position.set(Math.cos(angle) * 0.2, 0, Math.sin(angle) * 0.2);
        petal.rotation.y = -angle;
        petal.castShadow = true;
        head.add(petal);
    }

    group.add(head);
    group.scale.set(0.01, 0.01, 0.01);
    islandGroup.add(group);
    flowerObjects.push(group);
}

// 3D-бабочка
function spawnButterfly(idx) {
    const bf = new THREE.Group();
    const wingMat = new THREE.MeshStandardMaterial({
        color: idx % 2 === 0 ? 0x38bdf8 : 0xf472b6,
        emissive: idx % 2 === 0 ? 0x0284c7 : 0xdb2777,
        emissiveIntensity: 0.3,
        side: THREE.DoubleSide
    });
    const wingGeo = new THREE.CircleGeometry(0.14, 12);
    wingGeo.scale(1.3, 0.8, 1);

    const leftWing = new THREE.Mesh(wingGeo, wingMat);
    leftWing.position.x = -0.1;
    const rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightWing.position.x = 0.1;

    bf.add(leftWing, rightWing);
    bf.userData = { leftWing, rightWing, angle: idx * 2.5, radius: 1.3 + idx * 0.5, height: 1.5 + idx * 0.3 };
    islandGroup.add(bf);
    butterflies.push(bf);
}

// Анимация падения 3D-семечка и капель
function play3DPlantingAnimation() {
    const seed = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.4 })
    );
    seed.scale.set(0.8, 1.3, 0.8);
    seed.position.set(selectedPos.x, 3.2, selectedPos.z);
    islandGroup.add(seed);
    fallingItems.push({ mesh: seed, vy: -0.09, targetY: 0.15 });

    for (let i = 0; i < 8; i++) {
        const drop = new THREE.Mesh(
            new THREE.SphereGeometry(0.05, 8, 8),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        drop.position.set(
            selectedPos.x + (Math.random() - 0.5) * 1.4,
            2.6 + Math.random() * 1.2,
            selectedPos.z + (Math.random() - 0.5) * 1.4
        );
        islandGroup.add(drop);
        fallingItems.push({ mesh: drop, vy: -0.07 - Math.random() * 0.03, targetY: 0.15 });
    }
}

// Смена атмосферы (трава + солнце)
function updateAtmosphere(count) {
    const progress = Math.min(count / 6, 1);
    const grassPalette = [0x6d594a, 0x656d4a, 0x588157, 0x3a9d5d, 0x22c55e, 0x16a34a, 0x10b981];
    grassMat.color.setHex(grassPalette[Math.min(count, 6)]);

    if (count > 0) {
        sunMesh.material.opacity = Math.min(0.4 + progress * 0.6, 1);
        sunMesh.position.y = 1.6 + progress * 2.4;
        sunLight.intensity = 1.1 + progress * 0.6;
    } else {
        sunMesh.material.opacity = 0;
    }
    document.body.classList.toggle("daylight", count >= 4);
}

// Загрузка данных с сервера
async function loadField() {
    const res = await fetch(`/api/field/${ownerId}`);
    const data = await res.json();
flowerObjects.forEach(obj => islandGroup.remove(obj));
flowerObjects = [];
butterflies.forEach(bf => islandGroup.remove(bf));
butterflies = [];
const count = data.flowers ? data.flowers.length : 0;
updateAtmosphere(count);
const titleEl = document.getElementById("title");
const subEl = document.getElementById("subtitle");
if (count === 0) {
titleEl.innerText = isMyField ? "Поле ждёт рассвета" : "Земля друга ждёт тепла";
subEl.innerText = "Коснись 3D-поляны и посади первое семечко";
} else {
titleEl.innerText = count < 6 ? Рассвет начинается (${count}/6) : (isMyField ? "Твой 3D-сад полон света!" : "Сад друга расцвёл!");
subEl.innerText = Живых 3D-ростков на поляне: ${count};
data.flowers.forEach((f, idx) => {
// Распределяем цветы красиво по спирали Фибоначчи, чтобы не слипались
const angle = idx * 2.39996;
const radius = Math.min(2.3, 0.55 + Math.sqrt(idx) * 0.58);
const pos = new THREE.Vector3(Math.cos(angle) * radius, 0.14, Math.sin(angle) * radius);
create3DFlower(f, idx, pos);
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
    const link = ["https:/", "t.me", bot + "?start=field_" + ownerId].join("/");
    const text = "Мне сейчас пригодится немного тепла. Посади семечко добрых слов на моём 3D-поле 🌱";
    const url = ["https:/", "t.me", "share", "url?url=" + encodeURIComponent(link) + "&text=" + encodeURIComponent(text)].join("/");
    if (tg?.openTelegramLink) tg.openTelegramLink(url);
    else window.open(url, "_blank");
}

document.getElementById("water-btn").addEventListener("click", plantSeed);
document.getElementById("share-btn").addEventListener("click", shareField);
// Главный цикл рендеринга 60 FPS
const clock = new THREE.Clock();
function animate() {
requestAnimationFrame(animate);
const t = clock.getElapsedTime();
// Плавное дыхание/вращение 3D-острова
islandGroup.rotation.y = Math.sin(t * 0.35) * 0.22;
spotMarker.scale.setScalar(1 + Math.sin(t * 4) * 0.12);
// Рост и покачивание 3D-цветов на ветру
flowerObjects.forEach((fl) => {
const s = fl.scale.x;
if (s < 1) {
const next = Math.min(1, s + 0.045);
fl.scale.set(next, next, next);
}
fl.rotation.z = Math.sin(t * 1.8 + fl.userData.phase) * 0.06;
if (fl.userData.bounce > 0) {
fl.userData.bounce = Math.max(0, fl.userData.bounce - 0.05);
const b = 1 + Math.sin(fl.userData.bounce * Math.PI) * 0.28;
fl.scale.set(b, b, b);
}
});
// Полёт 3D-бабочек
butterflies.forEach((bf) => {
bf.userData.angle += 0.018;
const a = bf.userData.angle;
const r = bf.userData.radius;
bf.position.set(
Math.cos(a) * r,
bf.userData.height + Math.sin(t * 3 + a) * 0.22,
Math.sin(a) * r
);
bf.rotation.y = -a;
const flap = Math.sin(t * 18) * 0.65;
bf.userData.leftWing.rotation.z = flap;
bf.userData.rightWing.rotation.z = -flap;
});
// Падающие 3D-семечко и капли
for (let i = fallingItems.length - 1; i >= 0; i--) {
const item = fallingItems[i];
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
