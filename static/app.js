const tg = window.Telegram?.WebApp;
if (tg) {
    tg.ready();
    tg.expand();
}
const urlParams = new URLSearchParams(window.location.search);
function getTgUser() {
    return window.Telegram?.WebApp?.initDataUnsafe?.user || null;
}

const currentUser = getTgUser();
let startOwnerId = null;
const startParam = window.Telegram?.WebApp?.initDataUnsafe?.start_param || urlParams.get("tgWebAppStartParam");
if (startParam && startParam.startsWith("field_")) {
    startOwnerId = startParam.replace("field_", "").split("__")[0];
}

const myRealId = currentUser?.id ? String(currentUser.id) : null;
const ownerId = urlParams.get("owner") || startOwnerId || myRealId || "12345";
const senderName = currentUser?.first_name || "Добрый друг";
const isMyField = String(ownerId) === String(myRealId);
const STORAGE_KEY = "bloom_visited_fields_v1";
let lastFlowerCount = -1;


function getSavedFields() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
    catch (e) { return new Array(); }
}

function saveFriendField(id, label) {
    if (!id || String(id) === myRealId || String(id) === "12345") return;
    const list = getSavedFields().filter(item => String(item.id) !== String(id));
    list.unshift({ id: String(id), label: label || ("Поле #" + String(id).slice(-4)) });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 15)));
}

function goToField(targetId) {
    const url = new URL(window.location.href);
    url.searchParams.set("owner", String(targetId));
    window.location.href = url.toString();
}

function renderNavControls() {
    const navBar = document.getElementById("nav-bar");
    const menu = document.getElementById("friends-menu");
    if (!navBar || !menu) return;
    navBar.innerHTML = "";
    menu.innerHTML = "";


        const realUserId = getTgUser()?.id ? String(getTgUser().id) : null;
    if (String(ownerId) !== String(realUserId) && String(ownerId) !== "12345") {
        const homeBtn = document.createElement("button");
        homeBtn.className = "nav-chip";
        homeBtn.type = "button";
        homeBtn.innerText = "🏡 Моё поле";
        homeBtn.onclick = () => {
            const target = getTgUser()?.id || realUserId;
            const url = new URL(window.location.origin + window.location.pathname);
            if (target) url.searchParams.set("owner", String(target));
            window.location.href = url.toString();
        };
        navBar.appendChild(homeBtn);
    }


    const friends = getSavedFields();
    if (friends.length > 0) {
        const listBtn = document.createElement("button");
        listBtn.className = "nav-chip";
        listBtn.type = "button";
        listBtn.innerText = "🌿 Сады друзей (" + friends.length + ")";
        listBtn.onclick = () => menu.classList.toggle("open");
        navBar.appendChild(listBtn);

        friends.forEach(fr => {
            const item = document.createElement("button");
            item.className = "friend-item";
            item.type = "button";
            const isCurrent = String(fr.id) === String(ownerId);
            item.innerHTML = "<span>🌸 " + fr.label + "</span><span>" + (isCurrent ? "Вы здесь" : "Перейти →") + "</span>";
            item.onclick = () => goToField(fr.id);
            menu.appendChild(item);
        });
        }
        const soundBtn = document.createElement("button");
    soundBtn.className = "nav-chip";
    soundBtn.type = "button";
    soundBtn.innerText = window._soundOn ? "🔊 Звук" : "🔇 Звук";
    soundBtn.onclick = () => {
        if (!natureAudio) return;
        window._soundOn = natureAudio.toggle();
        soundBtn.innerText = window._soundOn ? "🔊 Звук" : "🔇 Звук";
        if (window._soundOn) natureAudio.playBirdChirp();
    };
    navBar.appendChild(soundBtn);
    
}

let selectedPos = new THREE.Vector3(0, 0.65, 0.5);
const butterflies = new Array();
const fallingItems = new Array();
const natureAudio = window.createNatureAudio ? window.createNatureAudio() : null;
const world = window.createNatureWorld(
    document.getElementById("canvas-container"),
    (pos) => { selectedPos.copy(pos); tg?.HapticFeedback?.selectionChanged(); },
        (f) => {
        const card = document.getElementById("note-card");
        const flowerIdx = world.flowerObjects.findIndex(obj => obj.userData?.data === f);
        if (window.playFlowerNote) {
            window.playFlowerNote(flowerIdx >= 0 ? flowerIdx : (f.id || 0));
        }
        card.innerText = "«" + f.message + "» — " + f.sender_name;
        card.classList.add("active-msg");
        tg?.HapticFeedback?.impactOccurred("light");
    }

);
const eco = window.createEcoSystem ? window.createEcoSystem(world.islandGroup, world.getHillHeight) : null;
function spawnButterfly(idx) {
    const bf = new THREE.Group();
    const wingMat = new THREE.MeshStandardMaterial({
        color: idx % 2 === 0 ? 0xfef08a : 0xfb923c, roughness: 0.6, side: THREE.DoubleSide
    });
    const wingGeo = new THREE.CircleGeometry(0.12, 12);
    wingGeo.scale(1.2, 0.85, 1);
    const leftWing = new THREE.Mesh(wingGeo, wingMat);
    leftWing.position.x = -0.09;
    const rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightWing.position.x = 0.09;
    bf.add(leftWing, rightWing);
    bf.userData = { leftWing, rightWing, angle: idx * 2.5, radius: 1.5 + idx * 0.6, height: 1.35 + idx * 0.25 };
    world.islandGroup.add(bf);
    butterflies.push(bf);
}

function play3DPlantingAnimation() {
    const seed = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 })
    );
    seed.scale.set(0.75, 1.35, 0.75);
    seed.position.set(selectedPos.x, 3.0, selectedPos.z);
    world.islandGroup.add(seed);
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
        world.islandGroup.add(drop);
        fallingItems.push({ mesh: drop, vy: -0.065 - Math.random() * 0.03, targetY: selectedPos.y });
    }
}

function updateAtmosphere(count) {
    const progress = Math.min(count / 6, 1);

    // Смена оттенка травы при росте поля
    const grassPalette = [0x57534e, 0x4d7c0f, 0x4d7c0f, 0x3f6212, 0x4d7c0f, 0x65a30d, 0x65a30d];
    if (world.grassMat) {
        world.grassMat.color.setHex(grassPalette[Math.min(count, 6)]);
    }

    // Плавный переход неба и тумана: ночь -> рассвет -> утро
    const nightSky = new THREE.Color(0x0b1021);
    const dawnSky = new THREE.Color(0x3b2d5e);
    const daySky = new THREE.Color(0x1b3b6f);
    const currentSky = new THREE.Color();

    if (progress < 0.5) {
        currentSky.lerpColors(nightSky, dawnSky, progress * 2);
    } else {
        currentSky.lerpColors(dawnSky, daySky, (progress - 0.5) * 2);
    }

    world.scene.background = currentSky;
    world.scene.fog.color = currentSky;

        const sunY = 4.2 + progress * 3.6;
    const sunX = 4.8 - progress * 1.2;
    if (world.sunGroup) {
        world.sunGroup.position.set(sunX, sunY, -14);


        const dawnSun = new THREE.Color(0xff5e3a);
        const daySun = new THREE.Color(0xfef3c7);
        const dawnHalo = new THREE.Color(0xff8a5b);
        const dayHalo = new THREE.Color(0xfde68a);

        if (world.sunGroup.children[0]) {
            world.sunGroup.children[0].material.color.lerpColors(dawnSun, daySun, progress);
        }
        if (world.sunGroup.children[1]) {
            world.sunGroup.children[1].material.color.lerpColors(dawnHalo, dayHalo, progress);
            world.sunGroup.children[1].material.opacity = 0.15 + progress * 0.2;
        }
    }

    if (world.sunLight) {
        world.sunLight.position.set(sunX, Math.max(sunY + 3.5, 2), 5);
        world.sunLight.color.lerpColors(new THREE.Color(0xff9e7d), new THREE.Color(0xffedd5), progress);
        world.sunLight.intensity = 0.4 + progress * 1.1;
    }
    if (world.hemiLight) {
        world.hemiLight.intensity = 0.35 + progress * 0.6;
    }

    document.body.classList.toggle("daylight", count >= 4);
}

async function loadField() {
    const res = await fetch("/api/field/" + ownerId);
    const data = await res.json();
        if (!isMyField) {
        const friendTitle = urlParams.get("name") || ("Сад друга #" + String(ownerId).slice(-4));
        saveFriendField(ownerId, friendTitle);
    }
        const realCount = data.flowers ? data.flowers.length : 0;
    const count = Number(urlParams.get("demo")) || realCount;
    if (count === lastFlowerCount) return;
    lastFlowerCount = count;

    renderNavControls();

    while (world.flowerObjects.length) world.islandGroup.remove(world.flowerObjects.pop());
    while (butterflies.length) world.islandGroup.remove(butterflies.pop());

    if (eco) eco.updateCount(count);
    updateAtmosphere(count);
    const titleEl = document.getElementById("title");
    const subEl = document.getElementById("subtitle");

    if (count === 0) {
        titleEl.innerText = isMyField ? "Поле ждёт рассвета" : "Земля друга ждёт тепла";
        subEl.innerText = "Коснись поляны на горизонте и посади первое семечко";
    } else {
        titleEl.innerText = count < 6 ? "Рассвет начинается (" + count + "/6)" : (isMyField ? "Твой сад полон света!" : "Сад друга расцвёл!");
        subEl.innerText = "Живых ростков на поляне: " + count;
                for (let idx = 0; idx < count; idx++) {
            const f = data.flowers?.at(idx) || { message: "Тестовый росток #" + (idx + 1), sender_name: "Проверка" };
            const angle = idx * 2.39996;
            const radius = Math.min(2.8, 0.65 + Math.sqrt(idx) * 0.65);
            const fx = Math.cos(angle) * radius;
            const fz = Math.sin(angle) * radius;
            world.addFlower(f, idx, new THREE.Vector3(fx, world.getHillHeight(fx, fz), fz));
        }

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

    const liveUser = getTgUser();
    const liveName = liveUser?.first_name || "Добрый друг";

    btn.disabled = true;
    btn.innerText = "Сажаем...";
    play3DPlantingAnimation();

    try {
        const res = await fetch("/api/water", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                owner_id: Number(ownerId),
                sender_name: liveName,
                message: text
            })
        });
        if (res.ok) {
            msgInput.value = "";
            tg?.HapticFeedback?.notificationOccurred("success");
            setTimeout(() => loadField(), 600);
        } else {
            const err = await res.json().catch(() => ({}));
            const card = document.getElementById("note-card");
            card.innerText = err.detail || "Напиши искренние слова поддержки, чтобы вырос цветок 🌱";
            card.classList.add("active-msg");
            tg?.HapticFeedback?.notificationOccurred("warning");
        }
    } catch (e) {
        const card = document.getElementById("note-card");
        card.innerText = "Ошибка связи с сервером, попробуй ещё раз 🌱";
        card.classList.add("active-msg");
    } finally {
        btn.disabled = false;
        btn.innerText = "🌱 Посадить семя";
    }
}

function shareField() {
    const bot = "yourwarmthofheartbot";
    const safeName = encodeURIComponent(getTgUser()?.first_name || "Добрый друг").replace(/%/g, "_");
    const link = new Array("https:/", "t.me", bot + "?start=field_" + ownerId + "__" + safeName).join("/");
    const text = "Мне сейчас пригодится немного тепла. Посади семечко добрых слов на моём поле 🌱";
    const url = new Array("https:/", "t.me", "share", "url?url=" + encodeURIComponent(link) + "&text=" + encodeURIComponent(text)).join("/");
    if (tg?.openTelegramLink) tg.openTelegramLink(url);
    else window.open(url, "_blank");
}



function shareField() {
    const bot = "yourwarmthofheartbot";
    const safeName = encodeURIComponent(getTgUser()?.first_name || "Добрый друг").replace(/%/g, "_");
    const link = new Array("https:/", "t.me", bot + "?start=field_" + ownerId + "__" + safeName).join("/");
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
    world.clouds.forEach(c => {
        c.mesh.position.x += c.speed;
        if (c.mesh.position.x > 11) c.mesh.position.x = -11;
    });
    for (let i = 0; i < world.bladeCount; i++) {
        const b = world.bladeData.at(i);
        const wind = Math.sin(t * 2.2 + b.phase + b.x * 0.7) * 0.14;
        world.dummy.position.set(b.x, b.y, b.z);
        world.dummy.rotation.set(b.tilt + wind, b.ry, b.tilt + wind * 0.5);
        world.dummy.scale.set(1, b.sc, 1);
        world.dummy.updateMatrix();
        world.grassBlades.setMatrixAt(i, world.dummy.matrix);
    }
    world.grassBlades.instanceMatrix.needsUpdate = true;
    world.islandGroup.rotation.y = world.getUserRotY() + Math.sin(t * 0.25) * 0.08;
        if (world.updateCamera) world.updateCamera();
    world.spotMarker.scale.setScalar(1 + Math.sin(t * 3.5) * 0.1);
    world.flowerObjects.forEach(fl => {
        const s = fl.scale.x;
        if (s < 0.62) fl.scale.setScalar(Math.min(0.62, s + 0.04));
        fl.rotation.z = Math.sin(t * 1.9 + fl.userData.phase) * 0.065;
        fl.rotation.x = Math.cos(t * 1.5 + fl.userData.phase) * 0.03;
        if (fl.userData.bounce > 0) {
            fl.userData.bounce = Math.max(0, fl.userData.bounce - 0.05);
            fl.scale.setScalar(0.62 * (1 + Math.sin(fl.userData.bounce * Math.PI) * 0.24));
        }
    });
    butterflies.forEach(bf => {
        bf.userData.angle += 0.015;
        const a = bf.userData.angle, r = bf.userData.radius;
        bf.position.set(Math.cos(a) * r, bf.userData.height + Math.sin(t * 2.8 + a) * 0.2, Math.sin(a) * r);
        bf.rotation.y = -a;
        const flap = Math.sin(t * 16) * 0.65;
        bf.userData.leftWing.rotation.z = flap;
        bf.userData.rightWing.rotation.z = -flap;
    });
    for (let i = fallingItems.length - 1; i >= 0; i--) {
        const item = fallingItems.at(i);
        item.mesh.position.y += item.vy;
        if (item.mesh.position.y <= item.targetY) {
            world.islandGroup.remove(item.mesh);
            fallingItems.splice(i, 1);
        }
    }
        if (eco) eco.animateEco(t);
    world.renderer.render(world.scene, world.camera);
}

window.addEventListener("resize", () => {
    world.camera.aspect = window.innerWidth / window.innerHeight;
    world.camera.updateProjectionMatrix();
    world.renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();
loadField();
setInterval(loadField, 10000);

