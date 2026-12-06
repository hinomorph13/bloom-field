const tg = window.Telegram?.WebApp;
if (tg) {
    tg.ready();
    tg.expand();
}

const urlParams = new URLSearchParams(window.location.search);
const currentUser = tg?.initDataUnsafe?.user;
const ownerId = urlParams.get("owner") || currentUser?.id || 12345;
const senderName = currentUser?.first_name || "Добрый друг";
const isMyField = String(ownerId) === String(currentUser?.id);

let selectedSpotPercent = 50; // Позиция посадки на холме (в %)

const soilEl = document.getElementById("soil");
const holeEl = document.getElementById("seed-hole");

// Выбор места на земле по клику
soilEl.addEventListener("click", (e) => {
    const rect = soilEl.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const percentX = Math.max(15, Math.min(85, Math.round((clickX / rect.width) * 100)));
    selectedSpotPercent = percentX;

    holeEl.style.left = percentX + "%";
    holeEl.style.top = "12%";
    if (tg?.HapticFeedback) tg.HapticFeedback.selectionChanged();
});

// Анимация падения семечка и дождя
function playPlantingAnimation() {
    const rect = soilEl.getBoundingClientRect();
    const targetX = rect.left + (rect.width * selectedSpotPercent) / 100;

    const seed = document.createElement("div");
    seed.className = "falling-seed";
    seed.innerText = "🌰";
    seed.style.left = targetX + "px";
    seed.style.top = (rect.top - 90) + "px";
    document.body.appendChild(seed);
    setTimeout(() => seed.remove(), 700);

    for (let i = 0; i < 12; i++) {
        setTimeout(() => {
            const drop = document.createElement("div");
            drop.className = "drop";
            drop.innerText = "💧";
            drop.style.left = (15 + Math.random() * 70) + "vw";
            document.body.appendChild(drop);
            setTimeout(() => drop.remove(), 1100);
        }, 250 + i * 65);
    }
}

async function loadField() {
    try {
        const res = await fetch(`/api/field/${ownerId}`);
        const data = await res.json();
        const titleEl = document.getElementById("title");
        const subEl = document.getElementById("subtitle");
        const hintEl = document.getElementById("soil-hint");

        // Удаляем старые ростки перед перерисовкой
        document.querySelectorAll(".plant-slot").forEach(el => el.remove());

        if (!data.flowers || data.flowers.length === 0) {
            titleEl.innerText = isMyField ? "Твое тихое поле спит" : "Земля друга ждет тепла";
            subEl.innerText = "Выбери место на почве и посади первое семечко";
            hintEl.style.display = "block";
            document.body.classList.remove("blooming");
        } else {
            titleEl.innerText = isMyField ? "Твое поле оживает!" : "Поле друга расцветает!";
            subEl.innerText = `Посажено ростков поддержки: ${data.flowers.length}`;
            hintEl.style.display = "none";
            document.body.classList.add("blooming");

            data.flowers.forEach((f, idx) => {
                const slot = document.createElement("div");
                slot.className = "plant-slot";
                // Распределяем ростки вдоль холма, чтобы они не перекрывали друг друга
                const posLeft = 18 + ((idx * 23 + (f.id * 13)) % 64);
                slot.style.left = posLeft + "%";
                slot.style.animationDelay = `${(idx % 4) * 0.15}s`;

                slot.innerHTML = `
                    <span class="plant-emoji">${f.flower_type}</span>
                    <div class="soil-mound"></div>
                `;

                slot.onclick = (ev) => {
                    ev.stopPropagation();
                    document.getElementById("note-card").innerText = `«${f.message}» — ${f.sender_name}`;
                    if (tg?.HapticFeedback) tg.HapticFeedback.impactOccurred("light");
                };
                soilEl.appendChild(slot);
            });
        }
    } catch (e) {
        console.error(e);
    }
}

async function plantSeed() {
    const msgInput = document.getElementById("msg");
    const btn = document.getElementById("water-btn");
    const text = msgInput.value.trim();
    if (!text) {
        msgInput.focus();
        return;
    }

    btn.disabled = true;
    btn.innerText = "Сажаем...";
    playPlantingAnimation();

    try {
        const res = await fetch("/api/water", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                owner_id: Number(ownerId),
                sender_name: senderName,
                message: text
            })
        });

        if (res.ok) {
            msgInput.value = "";
            if (tg?.HapticFeedback) tg.HapticFeedback.notificationOccurred("success");
            setTimeout(() => loadField(), 550);
        } else {
            const err = await res.json();
            alert(err.detail || "Не удалось посадить семечко");
        }
    } catch (e) {
        alert("Ошибка соединения с сервером");
    } finally {
        btn.disabled = false;
        btn.innerText = "🌰 Посадить семя";
    }
}

function shareField() {
    const botUsername = "yourwarmthofheartbot";
    const shareLink = ["https:/", "t.me", botUsername + "?start=field_" + ownerId].join("/");
    const shareText = "Мне сейчас очень пригодится немного тепла. Посади семечко добрых слов на моем поле 🌱";
    const tgShareUrl = ["https:/", "t.me", "share", "url?url=" + encodeURIComponent(shareLink) + "&text=" + encodeURIComponent(shareText)].join("/");

    if (tg && tg.openTelegramLink) {
        tg.openTelegramLink(tgShareUrl);
    } else if (navigator.clipboard) {
        navigator.clipboard.writeText(shareText + "\n" + shareLink);
        alert("Ссылка скопирована! Отправь ее другу в Telegram.");
    } else {
        window.open(tgShareUrl, "_blank");
    }
}

document.getElementById("water-btn").addEventListener("click", plantSeed);
document.getElementById("share-btn").addEventListener("click", shareField);

loadField();
