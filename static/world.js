window.createNatureWorld = function(container, onSelectSpot, onSelectFlower) {
    const scene = new THREE.Scene();
    const fogColor = new THREE.Color(0x1b2b44);
    scene.fog = new THREE.FogExp2(fogColor, 0.042);

    const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 120);
    camera.position.set(0, 3.1, 8.6);
    camera.lookAt(0, 0.65, 0);

    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const renderer = new THREE.WebGLRenderer({ 
      antialias: !isMobile, // сглаживание на мобильных сильно сажает FPS
      powerPreference: "high-performance" 
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(isMobile ? 1.25 : Math.min(window.devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = !isMobile; // отключаем реальные тени на телефонах (остаётся красивый градиент света)
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3f6212, 0.95);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xffedd5, 1.5);
    sunLight.position.set(6, 10, 5);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    scene.add(sunLight);
    
    const sunGroup = new THREE.Group();
    const sunCore = new THREE.Mesh(
        new THREE.SphereGeometry(1.35, 24, 24),
        new THREE.MeshBasicMaterial({ color: 0xffb703, transparent: true, opacity: 0.96, fog: false })
    );
    const sunInnerGlow = new THREE.Mesh(
        new THREE.SphereGeometry(2.1, 24, 24),
        new THREE.MeshBasicMaterial({ color: 0xfb8500, transparent: true, opacity: 0.35, fog: false })
    );
    const sunOuterGlow = new THREE.Mesh(
        new THREE.SphereGeometry(3.3, 24, 24),
        new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.14, fog: false })
    );
    sunGroup.add(sunCore);
    sunGroup.add(sunInnerGlow);
    sunGroup.add(sunOuterGlow);

    const rayGeo = new THREE.PlaneGeometry(0.16, 4.8);
    const rayMat = new THREE.MeshBasicMaterial({
        color: 0xffe8a3,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        fog: false
    });
    for (let i = 0; i < 6; i++) {
        const ray = new THREE.Mesh(rayGeo, rayMat);
        ray.rotation.z = (i / 6) * Math.PI;
        sunGroup.add(ray);
    }

    sunGroup.position.set(4.5, 2.2, -15);
    scene.add(sunGroup);

    // --- ГОРЫ НА ЗАДНЕМ ПЛАНЕ ---
    const mountainsGroup = new THREE.Group();
    const mountainGeo = new THREE.ConeGeometry(1, 1, 6); // 6 граней для стильного low-poly вида и высокого FPS
    const snowGeo = new THREE.ConeGeometry(0.36, 0.36, 6);

        const farMountainMat = new THREE.MeshStandardMaterial({
        color: 0x6366f1,      // насыщенный сине-фиолетовый хребет в дымке
        emissive: 0x1e1b4b,   // лёгкое собственное свечение, чтобы не проваливались в тень
        roughness: 0.85,
        flatShading: true
    });
    const nearMountainMat = new THREE.MeshStandardMaterial({
        color: 0x2e7d32,      // сочный лесной зелёный для ближних склонов
        emissive: 0x0b290e,
        roughness: 0.8,
        flatShading: true
    });
    const snowMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0x38bdf8,   // лёгкий ледяной голубой отблеск на снегу
        emissiveIntensity: 0.25,
        roughness: 0.4,
        flatShading: true
    });


    const peaks = [
        // Дальний ряд (выше и шире)
        { x: -16, z: -26, r: 8.5, h: 11.5, far: true, snow: true },
        { x: -7,  z: -28, r: 10.0, h: 14.0, far: true, snow: true },
        { x: 3,   z: -27, r: 9.0, h: 12.5, far: true, snow: true },
        { x: 13,  z: -26, r: 8.5, h: 11.0, far: true, snow: true },
        { x: 22,  z: -25, r: 7.5, h: 9.5, far: true, snow: false },
        // Ближний ряд (ниже и темнее для объёма)
        { x: -19, z: -20, r: 6.5, h: 7.5, far: false, snow: false },
        { x: -11, z: -21, r: 7.0, h: 8.2, far: false, snow: true },
        { x: -1,  z: -22, r: 6.5, h: 7.0, far: false, snow: false },
        { x: 9,   z: -21, r: 7.5, h: 8.8, far: false, snow: true },
        { x: 18,  z: -20, r: 6.0, h: 7.2, far: false, snow: false }
    ];

    peaks.forEach((p, idx) => {
        const peakGroup = new THREE.Group();
        const mesh = new THREE.Mesh(mountainGeo, p.far ? farMountainMat : nearMountainMat);
        mesh.scale.set(p.r, p.h, p.r);
        mesh.position.y = p.h * 0.5 - 3.5;
        mesh.rotation.y = idx * 0.7;
        peakGroup.add(mesh);

        if (p.snow) {
            const snow = new THREE.Mesh(snowGeo, snowMat);
            snow.scale.set(p.r, p.h, p.r);
            snow.position.y = p.h * 0.82 - 3.5;
            snow.rotation.y = idx * 0.7;
            peakGroup.add(snow);
        }

        peakGroup.position.set(p.x, 0, p.z);
        mountainsGroup.add(peakGroup);
    });

    scene.add(mountainsGroup);

    const clouds = new Array();
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.82, fog: true });
    const puffs = new Array(
        { x: 0, y: 0, z: 0, r: 0.85 }, { x: -0.75, y: -0.15, z: 0.1, r: 0.62 },
        { x: 0.8, y: -0.1, z: -0.05, r: 0.68 }, { x: 0.25, y: 0.35, z: 0.1, r: 0.58 }
    );
    new Array(
        { x: -5.5, y: 4.4, z: -10, s: 1.25 }, { x: 1.5, y: 5.1, z: -12, s: 1.45 },
        { x: 6.2, y: 3.9, z: -9, s: 1.1 }, { x: -2.2, y: 3.6, z: -7.5, s: 0.85 }
    ).forEach(c => {
        const cg = new THREE.Group();
        puffs.forEach(p => {
            const m = new THREE.Mesh(new THREE.SphereGeometry(p.r, 12, 10), cloudMat);
            m.position.set(p.x, p.y, p.z);
            m.scale.set(1.2, 0.72, 0.9);
            cg.add(m);
        });
        cg.position.set(c.x, c.y, c.z);
        cg.scale.setScalar(c.s);
        scene.add(cg);
        clouds.push({ mesh: cg, speed: 0.004 + Math.random() * 0.004 });
    });

    const islandGroup = new THREE.Group();
    scene.add(islandGroup);

    function getHillHeight(x, z) {
        const r = Math.hypot(x, z);
        if (r > 4.2) return -1.5;
        return Math.cos((r / 4.2) * (Math.PI / 2)) * 0.68 + Math.sin(x * 1.1) * Math.cos(z * 1.1) * 0.08;
    }

       const earthMesh = new THREE.Mesh(
        new THREE.ConeGeometry(4.15, 5.2, 48),
        new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.95 })
    );
    earthMesh.rotation.x = Math.PI;
    earthMesh.position.y = -2.55;
    islandGroup.add(earthMesh);

    const topGeo = new THREE.SphereGeometry(4.2, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.42);
    const posAttr = topGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i), vy = posAttr.getY(i), vz = posAttr.getZ(i);
        posAttr.setY(i, vy > 0 ? getHillHeight(vx, vz) : vy * 0.35);
    }
    topGeo.computeVertexNormals();

    const grassMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.9 });
    const grassMesh = new THREE.Mesh(topGeo, grassMat);
    grassMesh.receiveShadow = true;
    islandGroup.add(grassMesh);

    const bladeCount = 350;
    const bladeGeo = new THREE.ConeGeometry(0.032, 0.28, 4);
    bladeGeo.translate(0, 0.14, 0);
    const grassBlades = new THREE.InstancedMesh(bladeGeo, new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.85 }), bladeCount);
    const dummy = new THREE.Object3D();
    const bladeData = new Array();

    for (let i = 0; i < bladeCount; i++) {
        const a = Math.random() * Math.PI * 2, rad = Math.sqrt(Math.random()) * 3.75;
        const bx = Math.cos(a) * rad, bz = Math.sin(a) * rad, by = getHillHeight(bx, bz) - 0.02;
        const sc = 0.65 + Math.random() * 0.85, ry = Math.random() * Math.PI * 2, tilt = (Math.random() - 0.5) * 0.35;
        dummy.position.set(bx, by, bz);
        dummy.rotation.set(tilt, ry, tilt);
        dummy.scale.set(1, sc, 1);
        dummy.updateMatrix();
        grassBlades.setMatrixAt(i, dummy.matrix);
        grassBlades.setColorAt(i, new THREE.Color().setHSL(0.24 + (Math.random() - 0.5) * 0.05, 0.65, 0.32 + Math.random() * 0.14));
        bladeData.push({ x: bx, y: by, z: bz, sc, ry, tilt, phase: Math.random() * 6.28 });
    }
    grassBlades.instanceMatrix.needsUpdate = true;
    if (grassBlades.instanceColor) grassBlades.instanceColor.needsUpdate = true;
    islandGroup.add(grassBlades);
    // --- АККУРАТНЫЙ ДЕРЕВЯННЫЙ ЗАБОР ПО КРАЮ ПОЛЯНЫ ---
    const fenceGroup = new THREE.Group();
    const fenceMat = new THREE.MeshStandardMaterial({
        color: 0x8d5524,
        roughness: 0.85,
        flatShading: true
    });

    const postGeo = new THREE.CylinderGeometry(0.05, 0.06, 0.48, 6);
    const fenceRadius = 3.95; // точно по кромке зелёного холма
    const postCount = 30;
    const posts = [];

    for (let i = 0; i < postCount; i++) {
        const angle = (i / postCount) * Math.PI * 2;
        const px = Math.cos(angle) * fenceRadius;
        const pz = Math.sin(angle) * fenceRadius;
        const py = getHillHeight(px, pz);

        const post = new THREE.Mesh(postGeo, fenceMat);
        post.position.set(px, py + 0.18, pz);
        post.rotation.y = -angle;
        fenceGroup.add(post);
        posts.push(new THREE.Vector3(px, py, pz));
    }

    const railGeo = new THREE.BoxGeometry(1, 0.04, 0.03);
    for (let i = 0; i < postCount; i++) {
        const p1 = posts[i];
        const p2 = posts[(i + 1) % postCount];
        const dist = p1.distanceTo(p2);
        const midX = (p1.x + p2.x) * 0.5;
        const midY = (p1.y + p2.y) * 0.5;
        const midZ = (p1.z + p2.z) * 0.5;
        const angleY = Math.atan2(p2.z - p1.z, p2.x - p1.x);

        [0.12, 0.30].forEach((offsetY) => {
            const rail = new THREE.Mesh(railGeo, fenceMat);
            rail.scale.x = dist;
            rail.position.set(midX, midY + offsetY, midZ);
            rail.rotation.y = -angleY;
            fenceGroup.add(rail);
        });
    }

    islandGroup.add(fenceGroup);

    const spotMarker = new THREE.Mesh(
        new THREE.RingGeometry(0.16, 0.24, 32),
        new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    spotMarker.rotation.x = -Math.PI / 2;
    spotMarker.position.set(0, getHillHeight(0, 0.5) + 0.03, 0.5);
    islandGroup.add(spotMarker);

    const flowerObjects = new Array();
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let isDragging = false, prevX = 0, downX = 0, userRotY = 0;
    // --- ПРИБЛИЖЕНИЕ И ОТДАЛЕНИЕ ДВУМЯ ПАЛЬЦАМИ (PINCH-TO-ZOOM) И КОЛЁСИКОМ ---
    let targetZoom = 1.0;   // 1.0 = стандартный вид, 0.55 = близко, 1.45 = далеко
    let currentZoom = 1.0;
    let initialPinchDist = null;
    let initialZoom = 1.0;

    function getTouchDistance(touches) {
        const dx = touches[0].clientX - touches[1].clientX;
        const dy = touches[0].clientY - touches[1].clientY;
        return Math.hypot(dx, dy);
    }

    renderer.domElement.addEventListener('touchstart', (e) => {
        if (e.touches.length === 2) {
            initialPinchDist = getTouchDistance(e.touches);
            initialZoom = targetZoom;
        }
    }, { passive: true });

    renderer.domElement.addEventListener('touchmove', (e) => {
        if (e.touches.length === 2 && initialPinchDist) {
            const currentDist = getTouchDistance(e.touches);
            const scale = initialPinchDist / currentDist;
            // Ограничиваем зум от 0.52 (крупный план цветов) до 1.45 (общий вид на горы)
            targetZoom = Math.min(1.45, Math.max(0.52, initialZoom * scale));
        }
    }, { passive: true });

    renderer.domElement.addEventListener('touchend', () => {
        initialPinchDist = null;
    }, { passive: true });

    // Бонус: зум колёсиком мыши для проверки на компьютере
    renderer.domElement.addEventListener('wheel', (e) => {
        e.preventDefault();
        targetZoom = Math.min(1.45, Math.max(0.52, targetZoom + e.deltaY * 0.001));
    }, { passive: false });

    container.addEventListener("pointerdown", e => { isDragging = true; prevX = e.clientX; downX = e.clientX; });
    window.addEventListener("pointermove", e => { if (isDragging) { userRotY += (e.clientX - prevX) * 0.007; prevX = e.clientX; } });
    window.addEventListener("pointerup", e => {
        if (!isDragging) return;
        isDragging = false;
        if (Math.abs(e.clientX - downX) > 6) return;
        pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
        pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);

        const hitF = raycaster.intersectObjects(flowerObjects, true);
        if (hitF.length > 0) {
            let obj = hitF.at(0).object;
            while (obj && !obj.userData?.flowerData) obj = obj.parent;
            if (obj?.userData?.flowerData) { obj.userData.bounce = 1.0; onSelectFlower(obj.userData.flowerData); return; }
        }
        const hitG = raycaster.intersectObject(grassMesh);
        if (hitG.length > 0) {
            const pt = islandGroup.worldToLocal(hitG.at(0).point.clone());
            if (Math.hypot(pt.x, pt.z) <= 3.3) {
                const h = getHillHeight(pt.x, pt.z);
                spotMarker.position.set(pt.x, h + 0.03, pt.z);
                onSelectSpot(new THREE.Vector3(pt.x, h, pt.z));
            }
        }
    });

    function addFlower(flowerData, idx, pos) {
        const group = new THREE.Group();
        group.position.copy(pos);
        group.userData = { flowerData, phase: idx * 1.7, bounce: 0 };

        // 5 разных видов полевых цветов (форма + природная палитра)
        const speciesList = new Array(
            { type: 'daisy',     petal: 0xfffbeb, center: 0xf59e0b }, // Белая ромашка
            { type: 'poppy',     petal: 0xe11d48, center: 0x1e1b4b }, // Алый мак
            { type: 'bluebell',  petal: 0x3b82f6, center: 0xfef08a }, // Лесной колокольчик
            { type: 'lavender',  petal: 0xa855f7, center: 0xd8b4fe }, // Веточка лаванды
            { type: 'dandelion', petal: 0xfacc15, center: 0xfef9c3 }  // Пушистый одуванчик
        );
        const sp = speciesList.at(idx % speciesList.length);
        const stemH = (flowerData.message.length >= 25 ? 1.15 : 0.85) + (idx % 3) * 0.08;
        const bx = Math.sin(idx * 2.1) * 0.15;
        const bz = Math.cos(idx * 1.7) * 0.15;

        // Изогнутый живой стебель
        const curve = new THREE.CatmullRomCurve3(new Array(
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(bx * 0.5, stemH * 0.5, bz * 0.5),
            new THREE.Vector3(bx, stemH, bz)
        ));
        const stemMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.85 });
        group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.022, 8, false), stemMat));

        // Прикорневые листья
        const leafGeo = new THREE.SphereGeometry(0.18, 10, 8);
        leafGeo.scale(0.42, 0.12, 1.8);
        const leafMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.8, side: THREE.DoubleSide });
        for (let l = 0; l < 3; l++) {
            const leaf = new THREE.Mesh(leafGeo, leafMat);
            const la = (l / 3) * Math.PI * 2 + idx;
            leaf.position.set(Math.cos(la) * 0.11 + bx * 0.25, 0.14 + l * 0.16, Math.sin(la) * 0.11 + bz * 0.25);
            leaf.rotation.set(0.45, -la, 0);
            group.add(leaf);
        }

        const head = new THREE.Group();
        head.position.set(bx, stemH, bz);
        const petalMat = new THREE.MeshStandardMaterial({ color: sp.petal, roughness: 0.68, side: THREE.DoubleSide });

        if (sp.type === 'bluebell') {
            // Колокольчик: поникший купол-чашечка
            head.rotation.set(0.75, idx * 1.1, 0);
            const bell = new THREE.Mesh(
                new THREE.ConeGeometry(0.16, 0.26, 12, 1, true),
                petalMat
            );
            bell.position.y = -0.06;
            head.add(bell);
            const stamen = new THREE.Mesh(
                new THREE.SphereGeometry(0.045, 8, 8),
                new THREE.MeshStandardMaterial({ color: sp.center })
            );
            stamen.position.y = -0.14;
            head.add(stamen);

        } else if (sp.type === 'lavender') {
            // Лаванда: вертикальный колосок из множества мелких бутонов
            for (let k = 0; k < 14; k++) {
                const bud = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), petalMat);
                const angle = k * 1.9;
                const r = 0.055 * (1 - k / 18);
                bud.position.set(Math.cos(angle) * r, -0.22 + k * 0.032, Math.sin(angle) * r);
                head.add(bud);
            }

        } else if (sp.type === 'dandelion') {
            // Одуванчик: объёмная золотая шапка из двух ярусов лепестков
            head.rotation.set(0.25, idx * 0.7, 0);
            const core = new THREE.Mesh(
                new THREE.SphereGeometry(0.15, 14, 12),
                petalMat
            );
            core.scale.set(1.15, 0.75, 1.15);
            head.add(core);
            const fluff = new THREE.Mesh(
                new THREE.DodecahedronGeometry(0.17, 1),
                new THREE.MeshStandardMaterial({ color: sp.center, roughness: 0.9, transparent: true, opacity: 0.55 })
            );
            fluff.position.y = 0.03;
            head.add(fluff);

        } else {
            // Ромашка (много узких лепестков) или Мак (крупные широкие чашевидные лепестки)
            head.rotation.set(0.32, idx * 0.8, bx * 0.5);
            const centerMesh = new THREE.Mesh(
                new THREE.SphereGeometry(sp.type === 'poppy' ? 0.12 : 0.10, 14, 12),
                new THREE.MeshStandardMaterial({ color: sp.center, roughness: 0.9 })
            );
            centerMesh.scale.set(1, 0.65, 1);
            head.add(centerMesh);

            const n = sp.type === 'daisy' ? 11 : 5;
            const petalGeo = new THREE.SphereGeometry(0.14, 12, 10);
            if (sp.type === 'daisy') petalGeo.scale(0.48, 0.12, 1.65);
            else petalGeo.scale(1.15, 0.16, 1.35);

            for (let i = 0; i < n; i++) {
                const pPivot = new THREE.Group();
                pPivot.rotation.y = (i / n) * Math.PI * 2;
                const petal = new THREE.Mesh(petalGeo, petalMat);
                petal.position.set(0, 0.03, sp.type === 'daisy' ? 0.19 : 0.16);
                petal.rotation.x = sp.type === 'poppy' ? -0.45 : -0.22;
                pPivot.add(petal);
                head.add(pPivot);
            }
        }

        group.add(head);
        group.scale.set(0.01, 0.01, 0.01);
        islandGroup.add(group);
     

        flowerObjects.push(group);
    }


          return {
        scene, camera, renderer, islandGroup, sunGroup, sunLight, hemiLight, fogColor, grassMat,
        clouds, grassBlades, bladeData, bladeCount, dummy, spotMarker, flowerObjects,
        getHillHeight, addFlower, getUserRotY: () => userRotY,
        updateCamera() {
            currentZoom += (targetZoom - currentZoom) * 0.12;
            camera.position.set(0, 3.1 * currentZoom, 8.6 * currentZoom);
            camera.lookAt(0, 0.65, 0);
        }
    };
};


