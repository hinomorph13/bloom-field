window.createEcoSystem = function(islandGroup, getHillHeight) {
    const ecoGroup = new THREE.Group();
    islandGroup.add(ecoGroup);

    const trees = new Array();
    const mushrooms = new Array();
    const ants = new Array();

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

    function updateCount(count) {
        while (ecoGroup.children.length) ecoGroup.remove(ecoGroup.children.at(0));
        trees.length = 0;
        mushrooms.length = 0;
        ants.length = 0;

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
    }

    return { updateCount, animateEco };
};
