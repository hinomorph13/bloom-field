const tg = window.Telegram?.WebApp;
if (tg) { tg.ready(); tg.expand(); }

const urlParams = new URLSearchParams(window.location.search);
const currentUser = tg?.initDataUnsafe?.user;
const ownerId = urlParams.get("owner") || currentUser?.id || 12345;
const senderName = currentUser?.first_name || "Добрый друг";
const isMyField = String(ownerId) === String(currentUser?.id);

let selectedSpotPercent = 50;
const soilEl = document.getElementById("soil");
const holeEl = document.getElementById("seed-hole");

soilEl.addEventListener("click", (e) => {
    const rect = soilEl.getBoundingClientRect();
    const percentX = Math.max(15, Math.min(85, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    selectedSpotPercent = percentX;
    holeEl.style.left = percentX + "%";
    if (tg?.HapticFeedback) tg.HapticFeedback.selectionChanged();
});

function createPlantSVG(len, idx) {
    const colors = [
        { p: "#ff7675", c: "#ffeaa7" },
        { p: "#fdcb6e", c: "#e17055" },
        { p: "#a29bfe", c: "#ffeaa7" },
        { p: "#ff9ff3", c: "#feca57" },
        { p: "#74b9ff", c: "#ffeaa7" }
    ];
    const col = colors[idx % colors.length];
    if (len < 25) {
        return `<svg class="plant-svg" viewBox="0 0 60 90">
            <path d="M30 90 Q28 65 30 48" stroke="#2ecc71" stroke-width="4" fill="none" stroke-linecap="round"/>
            <path d="M30 72 Q15 64 14 54 Q25 56 30 68" fill="#27ae60"/>
            <path d="M30 64 Q45 56 46 46 Q35 48 30 60" fill="#2ecc71"/>
            <circle cx="30" cy="44" r="9" fill="${col.p}"/><circle cx="30" cy="44" r="4" fill="${col.c}"/>
        </svg>`;
    }
    return `<svg class="plant-svg" viewBox="0 0 60 90">
        <path d="M30 90 Q33 60 30 30" stroke="#27ae60" stroke-width="4.5" fill="none" stroke-linecap="round"/>
        <path d="M30 70 Q12 62 10 50 Q24 52 30 65" fill="#2ecc71"/>
        <path d="M30 56 Q48 48 50 36 Q36 38 30 51" fill="#27ae60"/>
        <circle cx="30" cy="18" r="8" fill="${col.p}"/><circle cx="20" cy="26" r="8" fill="${col.p}"/>
        <circle cx="40" cy="26" r="8" fill="${col.p}"/><circle cx="23" cy="36" r="8" fill="${col.p}"/>
        <circle cx="37" cy="36" r="8" fill="${col.p}"/><circle cx="30" cy="28" r="7" fill="${col.c}"/>
    </svg>`;
}

function updateAtmosphere(count) {
    const progress = Math.min(count / 6, 1);
    document.getElementById("sky-dawn").style.opacity = count === 0 ? 0 : Math.min(count / 3, 1);
    document.getElementById("sky-day").style.opacity = count <= 2 ? 0 : Math.min((count - 2) / 4, 1);

    const sunEl = document.getElementById("sun");
    if (count > 0) {
        sunEl.style.opacity = Math.min(0.35 + progress * 0.65, 1);
        sunEl.style.transform = `translateY(${140 - progress * 140}px) scale(${0.6 + progress * 0.45})`;
    } else {
        sunEl.style.opacity = 0;
    }

    const grass = ["#8c664d", "#8d7b48", "#7d8f42", "#629e3b", "#45b035", "#2ecc71", "#27ae60"];
    document.getElementById("grass-crust").style.borderTopColor = grass[Math.min(count, 6)];
    document.body.classList.toggle("daylight", count >= 4);
}

function updateEcosystem(count) {
    document.querySelectorAll(".worm, .butterfly").forEach(el => el.remove());
    for (let i = 0; i < Math.min(count, 3); i++) {
        const worm = document.createElement("div");
        worm.className = "worm";
        worm.style.left = (18 + i * 24) + "%";
        worm.style.top = (26 + i * 18) + "%";
        worm.style.animationDelay = `${i * 3}s`;

        for (let s = 0; s < 5; s++) {
            const seg = document.createElement("div");
            seg.className = "worm-seg";
            seg.style.animationDelay = `${s * 0.16}s`;
            worm.appendChild(seg);
        }
        soilEl.appendChild(worm);
    }

    if (count >= 3) {
        for (let i = 0; i < (count >= 6 ? 2 : 1); i++) {
            const bf = document.createElement("div");
            bf.className = "butterfly";
            bf.innerText = "🦋";
            bf.style.left = (22 + i * 35) + "%";
            bf.style.bottom = (105 + i * 18) + "%";
            bf.style.animationDelay = `${i * 3}s`;
            soilEl.appendChild(bf);
        }
    }
}

function playPlantingAnimation() {
    const rect = soilEl.getBoundingClientRect();
    const seed = document.createElement("div");
    seed.className = "falling-seed";
    seed.innerText = "🌰";
    seed.style.left = (rect.left + (rect.width * selectedSpotPercent) / 100) + "px";
    seed.style.top = (rect.top - 90) + "px";
    document.body.appendChild(seed);
    setTimeout(() => seed.remove(), 650);

    for (let i = 0; i < 10; i++) {
        setTimeout(() => {
            const drop = document.createElement("div");
            drop.className = "drop";
            drop.innerText = "💧";
            drop.style.left = (15 + Math.random() * 70) + "vw";
            document.body.appendChild(drop);
            setTimeout(() => drop.remove(), 1050);
        }, 200 + i * 65);
    }
}

async function loadField() {
    const res = await fetch(`/api/field/${ownerId}`);
    const data = await res.json();
    document.querySelectorAll(".plant-slot").forEach(el => el.remove());

    const count = data.flowers ? data.flowers.length : 0;
    updateAtmosphere(count);
    updateEcosystem(count);

    const titleEl = document.getElementById("title");
    const subEl = document.getElementById("subtitle");
    const hintEl = document.getElementById("soil-hint");

    if (count === 0) {
        titleEl.innerText = isMyField ? "Твое поле ждет рассвета" : "Земля друга ждет тепла";
        subEl.innerText = "Выбери лунку и посади первое семечко";
        hintEl.style.display = "block";
    } else {
        titleEl.innerText = count < 6 ? `Рассвет начинается (${count}/6)` : (isMyField ? "Твой сад полон света!" : "Сад друга расцвел!");
        subEl.innerText = `Живых ростков в земле: ${count}`;
        hintEl.style.display = "none";

        data.flowers.forEach((f, idx) => {
            const slot = document.createElement("div");
            slot.className = "plant-slot";
            slot.style.left = (18 + ((idx * 23 + (f.id * 13)) % 64)) + "%";
            slot.innerHTML = `${createPlantSVG(f.message.length, idx)}<div class="soil-mound"></div>`;
            slot.onclick = (ev) => {
                ev.stopPropagation();
                document.getElementById("note-card").innerText = `«${f.message}» — ${f.sender_name}`;
                if (tg?.HapticFeedback) tg.HapticFeedback.impactOccurred("light");
            };
            soilEl.appendChild(slot);
        });
    }
}

async function plantSeed() {
    const msgInput = document.getElementById("msg");
    const btn = document.getElementById("water-btn");
    const text = msgInput.value.trim();
    if (!text) return msgInput.focus();

    btn.disabled = true;
    btn.innerText = "Сажаем...";
    playPlantingAnimation();

    const res = await fetch("/api/water", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ owner_id: Number(ownerId), sender_name: senderName, message: text })
    });
    if (res.ok) {
        msgInput.value = "";
        if (tg?.HapticFeedback) tg.HapticFeedback.notificationOccurred("success");
        setTimeout(() => loadField(), 550);
    }
    btn.disabled = false;
    btn.innerText = "🌱 Посадить семя";
}

function shareField() {
    const bot = "yourwarmthofheartbot";
    const link = ["https:/", "t.me", bot + "?start=field_" + ownerId].join("/");
    const text = "Мне сейчас пригодится немного тепла. Посади семечко добрых слов на моем поле 🌱";
    const url = ["https:/", "t.me", "share", "url?url=" + encodeURIComponent(link) + "&text=" + encodeURIComponent(text)].join("/");
    if (tg?.openTelegramLink) tg.openTelegramLink(url);
    else window.open(url, "_blank");
}

document.getElementById("water-btn").addEventListener("click", plantSeed);
document.getElementById("share-btn").addEventListener("click", shareField);
loadField();
