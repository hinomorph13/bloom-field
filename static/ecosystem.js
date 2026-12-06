window.createEcoSystem = function(islandGroup, getHillHeight) {
    const ecoGroup = new THREE.Group();
    islandGroup.add(ecoGroup);

    const trees = new Array();
    const mushrooms = new Array();
    const ants = new Array();
    const vines = new Array();

    function createTree(x, z, scale) {
        const tg = new THREE.Group();
        const y = getHillHeight(x, z);
        tg.position.set(x, y - 0.05, z);

        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.95 });
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.22, 1.35, 10), trunkMat);
        trunk.position.y = 0.65;
        trunk.castShadow = true;
        tg.add(trunk);

        const crownColors = new Array(0x2d6a4f, 0x40916c, 0x52b788);
        const puffs = new Array(
            { x: 0, y: 1.55, z: 0, r: 0.72 },
            { x: -0.42, y: 1.32, z: 0.25, r: 0.52 },
            { x: 0.45, y: 1.35, z: -0.2, r: 0.55 },
            { x: 0.1, y: 1.88, z: 0.15, r: 0.48 },
            { x: -0.2, y: 1.4, z: -0.38, r: 0.46 }
        );
        puffs.forEach((p, i) => {
            const mat = new THREE.MeshStandardMaterial({
                color: crownColors.at(i % crownColors.length),
                roughness: 0.85
            });
            const m = new THREE.Mesh(new THREE.DodecahedronGeometry(p.r, 1), mat);
            m.position.set(p.x, p.y, p.z);
            m.castShadow = true;
            tg.add(m);
        });

        tg.scale.setScalar(0.01);
        tg.userData = { targetScale: scale, phase: Math.random() * 6.28 };
        ecoGroup.add(tg);
        trees.push(tg);
    }

    function createMushroom(x, z, isFlyAgaric) {
        const mg = new THREE.Group();
        const y = getHillHeight(x, z);
        mg.position.set(x, y - 0.02, z);

        const stem = new THREE.Mesh(
            new THREE.CylinderGeometry(0.025, 0.04, 0.16, 8),
            new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 })
        );
        stem.position.y = 0.08;
        mg.add(stem);

        const capColor = isFlyAgaric ? 0xdc2626 : 0x92400e;
        const cap = new THREE.Mesh(
            new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
            new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.65 })
        );
        cap.position.y = 0.14;
        mg.add(cap);

        if (isFlyAgaric) {
            const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
            for (let d = 0; d < 5; d++) {
                const a = (d / 5) * Math.PI * 2;
                const dot = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), dotMat);
                dot.position.set(Math.cos(a) * 0.065, 0.19, Math.sin(a) * 0.065);
                mg.add(dot);
            }
        }

        mg.scale.setScalar(0.01);
        mg.userData = { targetScale: 0.75 + Math.random() * 0.45 };
        ecoGroup.add(mg);
        mushrooms.push(mg);
    }

    function createAnt(idx) {
        const ag = new THREE.Group();
        const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.4 });

        const abdomen = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), bodyMat);
        abdomen.scale.set(0.85, 0.85, 1.3);
        abdomen.position.z = -0.045;

        const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), bodyMat);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), bodyMat);
        head.position.z = 0.038;

        ag.add(abdomen, thorax, head);
        ag.userData = {
            t: idx * 0.14,
            speed: 0.0018 + Math.random() * 0.0006,
            radiusX: 1.4 + (idx % 3) * 0.55,
            radiusZ: 1.1 + (idx % 2) * 0.65,
            offsetAngle: idx * 0.9
        };
        ecoGroup.add(ag);
        ants.push(ag);
    }
       function createVine(isLeft, withGrapes) {
        const vg = new THREE.Group();
        const side = isLeft ? -1 : 1;
        const pts = new Array();

        // Лоза спускается из верхнего угла неба дугой вдоль края экрана
        for (let i = 0; i <= 10; i++) {
            const p = i / 10;
            const vx = side * (4.1 - Math.sin(p * Math.PI * 0.65) * 1.35 + Math.sin(i * 1.4) * 0.18);
            const vy = 4.3 - p * 4.4;
            const vz = 1.6 + Math.cos(i * 0.9) * 0.25;
            pts.push(new THREE.Vector3(vx, vy, vz));
        }

        const vineCurve = new THREE.CatmullRomCurve3(pts);
        const vineMat = new THREE.MeshStandardMaterial({ color: 0x4d3319, roughness: 0.9 });
        vg.add(new THREE.Mesh(new THREE.TubeGeometry(vineCurve, 24, 0.04, 8, false), vineMat));

        // Крупные резные виноградные листья (создают живую рамку)
        const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.68, side: THREE.DoubleSide });
        const leafGeo = new THREE.CircleGeometry(0.42, 7);
        leafGeo.scale(1.15, 0.95, 1);

        for (let i = 1; i <= 10; i++) {
            const pt = vineCurve.getPoint(i / 10);
            const leaf = new THREE.Mesh(leafGeo, leafMat);
            leaf.position.set(pt.x - side * 0.14, pt.y, pt.z + 0.06);
            leaf.rotation.set(0.15, side * 0.25, side * (0.4 + (i % 2) * 0.35));
            vg.add(leaf);

            // Тонкие закрученные усики
            if (i % 2 === 0) {
                const tendril = new THREE.Mesh(
                    new THREE.TorusGeometry(0.11, 0.012, 6, 14, Math.PI * 1.6),
                    new THREE.MeshStandardMaterial({ color: 0x65a30d })
                );
                tendril.position.set(pt.x - side * 0.28, pt.y - 0.12, pt.z + 0.05);
                tendril.rotation.z = i;
                vg.add(tendril);
            }
        }

        // Тяжёлые грозди винограда, свисающие вниз (появляются с 75 сообщений)
        if (withGrapes) {
            const grapeMat = new THREE.MeshStandardMaterial({
                color: 0x581c87, emissive: 0x2e1065, emissiveIntensity: 0.18, roughness: 0.32
            });
            const berryGeo = new THREE.SphereGeometry(0.068, 10, 10);

            new Array(0.28, 0.55, 0.80).forEach((tPos, bIdx) => {
                const bp = vineCurve.getPoint(tPos);
                const bunch = new THREE.Group();
                bunch.position.set(bp.x - side * 0.18, bp.y - 0.08, bp.z + 0.12);

                const rows = new Array(
                    { y: -0.04, r: 0.10, n: 6 },
                    { y: -0.13, r: 0.08, n: 5 },
                    { y: -0.22, r: 0.055, n: 4 },
                    { y: -0.30, r: 0.02, n: 2 }
                );
                rows.forEach(row => {
                    for (let k = 0; k < row.n; k++) {
                        const ba = (k / row.n) * Math.PI * 2 + row.y * 8;
                        const berry = new THREE.Mesh(berryGeo, grapeMat);
                        berry.position.set(Math.cos(ba) * row.r, row.y, Math.sin(ba) * row.r);
                        bunch.add(berry);
                    }
                });
                bunch.userData = { phase: bIdx * 1.7 };
                vg.add(bunch);
            });
        }

        vg.userData = { phase: isLeft ? 0 : 2.1 };
        // Прикрепляем к сцене (не к острову), чтобы лозы висели с неба по краям экрана
        ecoGroup.parent.add(vg);
        vines.push(vg);
    }


    function updateCount(count) {
        while (ecoGroup.children.length) ecoGroup.remove(ecoGroup.children.at(0));
        trees.length = 0;
        mushrooms.length = 0;
        ants.length = 0;
        vines.length = 0;

        if (count < 50) return;

        const treeSpots = new Array(
            { x: -2.4, z: -1.6, s: 1.05 },
            { x: 2.5, z: -1.4, s: 0.95 },
            { x: -2.1, z: 1.8, s: 0.88 },
            { x: 2.2, z: 1.7, s: 1.0 },
            { x: 0.1, z: -2.7, s: 1.12 }
        );
        const numTrees = Math.min(5, 1 + Math.floor((count - 50) / 25));

        for (let i = 0; i < numTrees; i++) {
            const sp = treeSpots.at(i);
            createTree(sp.x, sp.z, sp.s);

            createMushroom(sp.x + 0.35, sp.z + 0.25, i % 2 === 0);
            createMushroom(sp.x - 0.28, sp.z + 0.32, false);
            createMushroom(sp.x + 0.18, sp.z - 0.36, i % 2 !== 0);
        }

        const numAnts = Math.min(14, 6 + Math.floor((count - 50) / 10));
        for (let a = 0; a < numAnts; a++) {
            createAnt(a);
        }
             if (count >= 65) {
         const hasGrapes = count >= 75;
         createVine(-Math.PI * 0.85, Math.PI * 0.35, hasGrapes); // Левый край заднего фона
         createVine(-Math.PI * 0.50, Math.PI * 0.35, hasGrapes); // Правый край заднего фона
     }

    }

    function animateEco(t) {
        trees.forEach(tr => {
            if (tr.scale.x < tr.userData.targetScale) {
                tr.scale.setScalar(Math.min(tr.userData.targetScale, tr.scale.x + 0.025));
            }
            tr.rotation.z = Math.sin(t * 1.1 + tr.userData.phase) * 0.025;
        });

        mushrooms.forEach(m => {
            if (m.scale.x < m.userData.targetScale) {
                m.scale.setScalar(Math.min(m.userData.targetScale, m.scale.x + 0.03));
            }
        });

        ants.forEach(ant => {
            ant.userData.t += ant.userData.speed;
            const a = ant.userData.t * Math.PI * 2 + ant.userData.offsetAngle;
            const x = Math.cos(a) * ant.userData.radiusX;
            const z = Math.sin(a) * ant.userData.radiusZ;
            const y = getHillHeight(x, z) + 0.025;

            const nextA = a + 0.05;
            const nx = Math.cos(nextA) * ant.userData.radiusX;
            const nz = Math.sin(nextA) * ant.userData.radiusZ;

            ant.position.set(x, y, z);
            ant.lookAt(nx, getHillHeight(nx, nz) + 0.025, nz);
            ant.position.y += Math.abs(Math.sin(t * 24 + ant.userData.offsetAngle)) * 0.008;
        });
    
        vines.forEach(v => {
            if (v.scale.x < 1) {
                v.scale.setScalar(Math.min(1, v.scale.x + 0.02));
            }
        });
 }
    return { updateCount, animateEco };
};
