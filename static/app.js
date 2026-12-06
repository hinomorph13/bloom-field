const tg = window.Telegram?.WebApp;
if (tg) {
    tg.ready();
    tg.expand();
}

const urlParams = new URLSearchParams(window.location.search);
const currentUser = tg?.initDataUnsafe?.user;
const ownerId = urlParams.get("owner") || currentUser?.id || 12345;
const senderName = currentUser?.first_name || "Добрый друг";

function spawnRain() {
    for (let i = 0; i < 14; i++) {
        setTimeout(() => {
            const drop = document.createElement("div");
            drop.className = "drop";
            drop.innerText = "💧";
            drop.style.left = Math.random() * 95 + "vw";
            document.body.appendChild(drop);
            setTimeout(() => drop.remove(), 1200);
        }, i * 70);
    }
}

async function loadField() {
    try {
        const res = await fetch(`/api/field/${ownerId}`);
        const data = await res.json();
        const fieldEl = document.getElementById("field");
        const titleEl = document.getElementById("title");
        const subEl = document.getElementById("subtitle");

        fieldEl.innerHTML = "";

        if (!data.flowers || data.flowers.length === 0) {
            titleEl.innerText = "Земля сухая и тихая";
            subEl.innerText = "Оставь первое теплое слово, чтобы появился росток";
            document.body.classList.remove("blooming");
            fieldEl.innerHTML = `<div class="dry-ground"><span class="dry-icon">🥀</span>Здесь пока пусто, но твое слово все изменит</div>`;
        } else {
            titleEl.innerText = `Поле расцветает!`;
            subEl.innerText = `Теплых слов на этом лугу: ${data.flowers.length}`;
            document.body.classList.add("blooming");

            data.flowers.forEach((f, idx) => {
                const span = document.createElement("span");
                span.className = "flower";
                span.style.animationDelay = `${(idx % 5) * 0.2}s`;
                span.innerText = f.flower_type;
                span.onclick = () => {
                    document.getElementById("note-card").innerText = `«${f.message}» — ${f.sender_name}`;
                    if (tg?.HapticFeedback) tg.HapticFeedback.impactOccurred("light");
                };
                fieldEl.appendChild(span);
            });
        }
    } catch (e) {
        console.error(e);
    }
}

async function sendWater() {
    const msgInput = document.getElementById("msg");
    const btn = document.getElementById("water-btn");
    const text = msgInput.value.trim();
    if (!text) return;

    btn.disabled = true;
    btn.innerText = "Поливаем...";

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
            spawnRain();
            if (tg?.HapticFeedback) tg.HapticFeedback.notificationOccurred("success");
            await loadField();
        } else {
            const err = await res.json();
            alert(err.detail || "Не удалось отправить сообщение");
        }
    } catch (e) {
        alert("Ошибка соединения с сервером");
    } finally {
        btn.disabled = false;
        btn.innerText = "💧 Полить словом";
    }
}

function shareField() {
    const botUsername = "yourwarmthofheartbot";
    const shareLink = ["https:/", "t.me", botUsername + "?start=field_" + ownerId].join("/");
    const shareText = "Мне сейчас очень пригодится немного тепла. Полей мое тихое поле добрым словом 🌱";
    const tgShareUrl = ["https:/", "t.me", "share", "url?url=" + encodeURIComponent(shareLink) + "&text=" + encodeURIComponent(shareText)].join("/");

    if (tg && tg.openTelegramLink) {
        tg.openTelegramLink(tgShareUrl);
    } else if (navigator.clipboard) {
        navigator.clipboard.writeText(shareText + "\n" + shareLink);
        alert("Ссылка на твое поле скопирована! Отправь ее другу в чат.");
    } else {
        window.open(tgShareUrl, "_blank");
    }
}


document.getElementById("water-btn").addEventListener("click", sendWater);
document.getElementById("share-btn").addEventListener("click", shareField);

loadField();
