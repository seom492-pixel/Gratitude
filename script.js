
/* 하루서재 앱: 중복 실행 방지 */
(() => {
if (window.__HARUSEOJAE_APP_STARTED__) return;
window.__HARUSEOJAE_APP_STARTED__ = true;

/* =====================================
   01. 데이터 불러오기
===================================== */

const $ = id => document.getElementById(id);

const getData = (key, fallback) => {
    try {
        const value = localStorage.getItem(key);
        return value ? JSON.parse(value) : fallback;
    } catch {
        return fallback;
    }
};

let diaries = getData("diaries", {});
let goals = getData("goals", []);
let answers = getData("gratitudeAnswers", {});
let points = getData("libraryPoints", 0);
let nickname = localStorage.getItem("libraryNickname") || "소중한 하루";
let rewards = getData("libraryRewards", { diaries: [], answers: [], goals: [] });
let equip = getData("libraryEquip", {});

let selectedMood = "";
let currentDate = new Date();
let selectedCalendarDate = "";
let currentQuestion = null;
let curTab = "hair";

const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};


/* =====================================
   02. 저장 함수
===================================== */

function saveAll() {
    localStorage.setItem("diaries", JSON.stringify(diaries));
    localStorage.setItem("goals", JSON.stringify(goals));
    localStorage.setItem("gratitudeAnswers", JSON.stringify(answers));
    localStorage.setItem("libraryPoints", JSON.stringify(points));
    localStorage.setItem("libraryNickname", nickname);
    localStorage.setItem("libraryRewards", JSON.stringify(rewards));
    localStorage.setItem("libraryEquip", JSON.stringify(equip));
}


/* =====================================
   03. 경험치 및 레벨
===================================== */

const MAXLV = 20;
const xpFor = L => 15 * L * (L - 1);

const TITLES = [
    "새내기 독자", "책갈피 수집가", "조용한 열람자",
    "밤의 독서가", "단골 사서", "서고 지킴이",
    "필사가", "밤의 필경사", "수석 사서", "도서관장"
];

const levelTitle = L =>
    TITLES[Math.min(Math.floor((L - 1) / 2), TITLES.length - 1)];

function getLevel() {
    let L = 1;
    while (L < MAXLV && points >= xpFor(L + 1)) L++;
    return L;
}

let lastLv = getData("libraryLastLevel", null);
if (lastLv === null) lastLv = getLevel();

function toast(html) {
    const t = document.createElement("div");
    t.className = "toast";
    t.innerHTML = html;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 4200);
}

function levelUp(from, to) {
    const names = Object.values(LIB).flat()
        .filter(i => i.lv > from && i.lv <= to)
        .map(i => i.name);

    toast(`📜 Lv.${to} · ${levelTitle(to)}<br><small>새로운 물건이 서고에 도착했어요${names.length ? " — " + names.join(", ") : ""}</small>`);
}

function updatePoints() {
    const L = getLevel();
    const a = xpFor(L);
    const b = xpFor(L + 1);
    const pct = L >= MAXLV ? 100 : (points - a) / (b - a) * 100;

    const set = (id, v) => {
        const e = $(id);
        if (e) e.textContent = v;
    };

    set("myPoints", points + " XP");
    set("profilePoints", points + " XP");
    set("levelText", "Lv." + L);
    set("levelTitle", levelTitle(L));
    set("levelRemain", L >= MAXLV ? "최고 레벨 달성 📚" : `다음 레벨까지 ${b - points} XP`);
    set("profileLevel", `LV.${L} · ${levelTitle(L)}`);
    set("shopLevel", `Lv.${L} · ${levelTitle(L)}`);

    $("levelBar").style.width = pct + "%";

    $("xpNext").innerHTML = L >= MAXLV
        ? "최고 레벨에 도달했어요 📚"
        : `다음 레벨까지 ${b - points} XP<div class="xp-bar"><div style="width:${pct}%"></div></div>`;

    if (L > lastLv) levelUp(lastLv, L);

    if (L !== lastLv) {
        lastLv = L;
        localStorage.setItem("libraryLastLevel", JSON.stringify(L));
        renderShop();
    }
}


/* =====================================
   04. 닉네임
===================================== */

function updateNickname() {
    $("openProfile").textContent = "📇 " + nickname;
    $("welcomeName").textContent = nickname;
    $("profileName").textContent = nickname;
    $("nicknameInput").value = nickname;
}

const profileModal = $("profileModal");

$("openProfile").addEventListener("click", () =>
    profileModal.classList.add("show")
);

$("editNickname").addEventListener("click", () =>
    profileModal.classList.add("show")
);

$("closeProfile").addEventListener("click", () =>
    profileModal.classList.remove("show")
);

$("saveNickname").addEventListener("click", () => {
    const value = $("nicknameInput").value.trim();

    if (!value) {
        alert("열람자 이름을 적어 주세요.");
        return;
    }

    nickname = value;
    saveAll();
    updateNickname();
    profileModal.classList.remove("show");
    alert("열람자 카드에 새 이름이 적혔어요. ✒");
});

profileModal.addEventListener("click", e => {
    if (e.target === profileModal) {
        profileModal.classList.remove("show");
    }
});


/* =====================================
   05. 상단 날짜 및 페이지 이동
===================================== */

$("todayDate").textContent = new Date().toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long"
});

$("diaryDate").value = today();

function showPage(id) {
    document.querySelectorAll(".page").forEach(page =>
        page.classList.remove("active")
    );

    document.querySelectorAll(".nav-btn").forEach(btn =>
        btn.classList.remove("active")
    );

    $(id).classList.add("active");
    document.querySelector(`[data-page="${id}"]`).classList.add("active");

    if (id === "diary") loadDiary();
    if (id === "calendar") renderCalendar();
    if (id === "goals") renderGoals();
    if (id === "my") renderShop();

    updateAll();
}

document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.addEventListener("click", () => showPage(btn.dataset.page));
});

$("goDiary").addEventListener("click", () => showPage("diary"));


/* =====================================
   06. 감사 질문
===================================== */

const questions = [
    { id: "weather", icon: "☁", title: "오늘의 날씨는 어땠나요?", description: "오늘의 날씨가 내 기분에 어떤 영향을 주었나요?" },
    { id: "happy", icon: "☀", title: "오늘 가장 좋았던 일은?", description: "오늘 나를 웃게 만들었던 순간을 떠올려 보세요." },
    { id: "person", icon: "♡", title: "오늘 고마웠던 사람은?", description: "나에게 따뜻함을 전해준 사람은 누구인가요?" },
    { id: "nature", icon: "♧", title: "오늘 발견한 작은 행복은?", description: "평소에는 지나쳤지만 오늘 발견한 소중한 것은?" },
    { id: "comfort", icon: "☁", title: "나를 편안하게 해준 것은?", description: "마음이 쉬어갈 수 있었던 순간은 언제인가요?" },
    { id: "praise", icon: "☆", title: "오늘 나를 칭찬한다면?", description: "작더라도 오늘 내가 해낸 일을 생각해 보세요." },
    { id: "tomorrow", icon: "☾", title: "내일 기대되는 일은?", description: "내일을 기다리게 만드는 작은 즐거움은 무엇인가요?" }
];

const modal = $("questionModal");

document.querySelectorAll(".bubble").forEach(bubble => {
    bubble.addEventListener("click", () => {
        const q = questions.find(item =>
            item.id === bubble.dataset.question
        );

        if (!q) return;

        currentQuestion = q;

        $("modalIcon").textContent = q.icon;
        $("modalTitle").textContent = q.title;
        $("modalDescription").textContent = q.description;
        $("modalAnswer").value = answers[today()]?.[q.id] || "";

        modal.classList.add("show");
    });
});

function closeQuestionModal() {
    modal.classList.remove("show");
}

$("closeModal").addEventListener("click", closeQuestionModal);

modal.addEventListener("click", e => {
    if (e.target === modal) closeQuestionModal();
});

document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
        closeQuestionModal();
        profileModal.classList.remove("show");
    }
});


/* =====================================
   07. 감사 질문 답변 저장
===================================== */

$("saveAnswer").addEventListener("click", () => {
    if (!currentQuestion) return;

    const value = $("modalAnswer").value.trim();

    if (!value) {
        alert("감사한 순간을 적어주세요.");
        return;
    }

    const date = today();
    const id = currentQuestion.id;

    if (!answers[date]) answers[date] = {};

    const isFirst = !answers[date][id];

    answers[date][id] = value;

    if (isFirst && !rewards.answers.includes(date + "_" + id)) {
        rewards.answers.push(date + "_" + id);
        points += 2;
        alert("감사 한 방울을 기록했어요! +2 XP 💧");
    } else {
        alert("감사 기록이 수정되었어요. ♡");
    }

    saveAll();
    updateAll();
    closeQuestionModal();
});

function updateBubbleStatus() {
    document.querySelectorAll(".bubble").forEach(bubble => {
        const saved = answers[today()]?.[bubble.dataset.question];
        bubble.classList.toggle("answered", Boolean(saved));
    });
}


/* =====================================
   08. 오늘의 랜덤 질문
===================================== */

function changeQuestion() {
    const q = questions[Math.floor(Math.random() * questions.length)];
    $("dailyQuestion").textContent = q.title;
}

$("randomQuestion").addEventListener("click", changeQuestion);
changeQuestion();


/* =====================================
   09. 감사일기 기분 선택
===================================== */

document.querySelectorAll(".mood").forEach(btn => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".mood").forEach(item =>
            item.classList.remove("selected")
        );

        btn.classList.add("selected");
        selectedMood = btn.dataset.mood;
    });
});


/* =====================================
   10. 감사일기 불러오기
===================================== */

function loadDiary() {
    const date = $("diaryDate").value;
    if (!date) return;

    const data = diaries[date] || {};

    $("gratitude1").value = data.gratitude1 || "";
    $("gratitude2").value = data.gratitude2 || "";
    $("gratitude3").value = data.gratitude3 || "";
    $("selfMessage").value = data.selfMessage || "";

    selectedMood = data.mood || "";

    document.querySelectorAll(".mood").forEach(btn => {
        btn.classList.toggle(
            "selected",
            btn.dataset.mood === selectedMood
        );
    });
}

$("diaryDate").addEventListener("change", loadDiary);


/* =====================================
   11. 감사일기 저장 및 경험치 지급
===================================== */

$("saveDiary").addEventListener("click", () => {
    const date = $("diaryDate").value;

    if (!date) {
        alert("날짜를 선택해 주세요.");
        return;
    }

    const data = {
        gratitude1: $("gratitude1").value.trim(),
        gratitude2: $("gratitude2").value.trim(),
        gratitude3: $("gratitude3").value.trim(),
        mood: selectedMood,
        selfMessage: $("selfMessage").value.trim()
    };

    if (!Object.values(data).some(value => String(value).trim())) {
        alert("감사한 순간을 하나 이상 작성해 주세요.");
        return;
    }

    const firstWriting = !diaries[date];

    diaries[date] = data;

    if (firstWriting && !rewards.diaries.includes(date)) {
        rewards.diaries.push(date);
        points += 10;
        alert("감사일기가 저장되었어요! 첫 기록 보상 +10 XP 🌷");
    } else {
        alert("감사일기가 수정되었어요. ♡");
    }

    saveAll();
    updateAll();
    renderCalendar();
});


/* =====================================
   12. 달력
===================================== */

function renderCalendar() {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    $("monthTitle").textContent = `${year}년 ${month + 1}월`;

    const grid = $("calendarGrid");
    grid.innerHTML = "";

    ["일", "월", "화", "수", "목", "금", "토"].forEach(day => {
        const el = document.createElement("div");
        el.className = "calendar-day weekday";
        el.textContent = day;
        grid.appendChild(el);
    });

    const first = new Date(year, month, 1).getDay();
    const last = new Date(year, month + 1, 0).getDate();

    for (let i = 0; i < first; i++) {
        grid.appendChild(document.createElement("div"));
    }

    for (let day = 1; day <= last; day++) {
        const date = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

        const el = document.createElement("div");
        el.className = "calendar-day";
        el.textContent = day;

        if (diaries[date]) {
            el.classList.add("has-record");

            const icon = document.createElement("span");
            icon.className = "plant-icon";
            icon.textContent = "🌱";
            el.appendChild(icon);
        }

        if (selectedCalendarDate === date) {
            el.classList.add("selected");
        }

        el.addEventListener("click", () => {
            selectedCalendarDate = date;
            renderCalendar();
            showRecord(date);
        });

        grid.appendChild(el);
    }
}

$("prevMonth").addEventListener("click", () => {
    currentDate.setMonth(currentDate.getMonth() - 1);
    renderCalendar();
});

$("nextMonth").addEventListener("click", () => {
    currentDate.setMonth(currentDate.getMonth() + 1);
    renderCalendar();
});


/* =====================================
   13. 달력에서 기록 보기
===================================== */

function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function showRecord(date) {
    const detail = $("recordDetail");
    const data = diaries[date];

    if (!data) {
        detail.innerHTML = `
            <h3>🌿 아직 작성된 기록이 없어요.</h3>
            <p>이 날의 감사한 순간을 새롭게 기록해 보세요.</p>
        `;
        return;
    }

    detail.innerHTML = `
        <h3>📖 ${date}의 감사일기</h3>
        <p>🌷 첫 번째 감사: ${escapeHTML(data.gratitude1)}</p>
        <p>🌿 두 번째 감사: ${escapeHTML(data.gratitude2)}</p>
        <p>☀ 세 번째 감사: ${escapeHTML(data.gratitude3)}</p>
        <p>💛 오늘의 기분: ${escapeHTML(data.mood)}</p>
        <p>💌 나에게 한마디: ${escapeHTML(data.selfMessage)}</p>
        <button id="editRecord">이 기록 수정하기 →</button>
    `;

    $("editRecord").addEventListener("click", () => {
        $("diaryDate").value = date;
        loadDiary();
        showPage("diary");
    });
}


/* =====================================
   14. 목표 추가 및 달성
===================================== */

function addGoal() {
    const input = $("goalInput");
    const title = input.value.trim();

    if (!title) {
        alert("목표를 입력해 주세요.");
        return;
    }

    goals.push({
        id: Date.now(),
        title,
        completed: false
    });

    input.value = "";
    saveAll();
    renderGoals();
}

$("addGoal").addEventListener("click", addGoal);

$("goalInput").addEventListener("keydown", e => {
    if (e.key === "Enter") addGoal();
});

function renderGoals() {
    const list = $("goalList");
    list.innerHTML = "";

    if (goals.length === 0) {
        const empty = document.createElement("div");
        empty.className = "empty-goal";
        empty.textContent = "아직 등록한 목표가 없어요. 작은 목표부터 시작해 보세요. 🌱";
        list.appendChild(empty);
    }

    goals.forEach(goal => {
        const item = document.createElement("div");
        item.className = "goal-item" + (goal.completed ? " done" : "");

        const label = document.createElement("label");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = goal.completed;

        const text = document.createElement("span");
        text.textContent = goal.title;

        checkbox.addEventListener("change", () => {
            if (checkbox.checked && !goal.completed) {
                const key = today() + "_" + goal.id;

                if (!rewards.goals.includes(key)) {
                    rewards.goals.push(key);
                    points += 5;
                }
            }

            goal.completed = checkbox.checked;
            saveAll();
            renderGoals();
        });

        label.append(checkbox, text);

        const del = document.createElement("button");
        del.className = "delete-goal";
        del.textContent = "삭제";

        del.addEventListener("click", () => {
            goals = goals.filter(g => g.id !== goal.id);
            saveAll();
            renderGoals();
        });

        item.append(label, del);
        list.appendChild(item);
    });

    const completed = goals.filter(g => g.completed).length;
    $("goalProgress").textContent = `${completed} / ${goals.length} 달성`;

    updateAll();
}


/* =====================================
   15. 아이템 데이터
===================================== */

const LIB = {
   hair: [
    { id: "h0", name: "긴 갈색 생머리", lv: 1, file: "1.png", tags: ["긴머리"] },
    { id: "h1", name: "브라운 치비 헤어", lv: 1, file: "2.png", tags: ["긴머리"] },
    { id: "h2", name: "금발 웨이브", lv: 2, file: "3.png", tags: ["긴머리", "웨이브"] },
    { id: "h3", name: "크림 리본 헤어", lv: 2, file: "4.png", tags: ["묶음"] },
    { id: "h4", name: "양갈래 땋은 머리", lv: 3, file: "5.png", tags: ["묶음"] },
    { id: "h5", name: "진주 머리띠 금발", lv: 3, file: "6.png", tags: ["긴머리"] },
    { id: "h6", name: "크림 리본 번헤어", lv: 4, file: "7.png", tags: ["묶음"] },
    { id: "h7", name: "브라운 웨이브", lv: 4, file: "8.png", tags: ["긴머리", "웨이브"] },
    { id: "h8", name: "핑크 헤어", lv: 5, file: "9.png", tags: ["묶음"] },
    { id: "h9", name: "브라운 단발", lv: 5, file: "10.png", tags: ["단발"] }
],

    outfit: [
        { id: "t0", name: "크림 카라 셔츠", lv: 1, row: 0, col: 0 },
        { id: "t1", name: "브라운 뷔스티에", lv: 1, row: 0, col: 1 },
        { id: "t2", name: "케이블 니트", lv: 1, row: 0, col: 2 },
        { id: "t3", name: "곰돌이 맨투맨", lv: 2, row: 0, col: 3 },
        { id: "t4", name: "스트라이프 니트", lv: 2, row: 0, col: 4 },
        { id: "t5", name: "후드 니트", lv: 3, row: 0, col: 5 },
        { id: "t6", name: "브라운 가디건", lv: 3, row: 0, col: 6 },
        { id: "t7", name: "리본 블라우스", lv: 4, row: 0, col: 7 },
        { id: "t8", name: "브라운 베스트", lv: 5, row: 0, col: 8 },
        { id: "t9", name: "다크 가디건", lv: 6, row: 0, col: 9 }
    ],

    outer: [
        { id: "x0", name: "크림 가디건", lv: 1, row: 1, col: 0 },
        { id: "x1", name: "브라운 재킷", lv: 2, row: 1, col: 1 },
        { id: "x2", name: "더플 코트", lv: 3, row: 1, col: 2 },
        { id: "x3", name: "포켓 패딩", lv: 3, row: 1, col: 3 },
        { id: "x4", name: "바시티 재킷", lv: 4, row: 1, col: 4 },
        { id: "x5", name: "퀼팅 점퍼", lv: 5, row: 1, col: 5 },
        { id: "x6", name: "후드 코트", lv: 5, row: 1, col: 6 },
        { id: "x7", name: "벨트 코트", lv: 6, row: 1, col: 7 },
        { id: "x8", name: "체크 머플러", lv: 7, row: 1, col: 8 },
        { id: "x9", name: "크림 머플러", lv: 8, row: 1, col: 9 }
    ],

    dress: [
        { id: "d0", name: "브라운 원피스", lv: 2, row: 3, col: 0 },
        { id: "d1", name: "체크 원피스", lv: 3, row: 3, col: 1 },
        { id: "d2", name: "리본 원피스", lv: 3, row: 3, col: 2 },
        { id: "d3", name: "브라운 퍼프 원피스", lv: 4, row: 3, col: 3 },
        { id: "d4", name: "플라워 원피스", lv: 5, row: 3, col: 4 },
        { id: "d5", name: "크림 원피스", lv: 5, row: 3, col: 5 },
        { id: "d6", name: "레이어드 원피스", lv: 6, row: 3, col: 6 },
        { id: "d7", name: "멜빵 원피스", lv: 7, row: 3, col: 7 },
        { id: "d8", name: "셔츠 원피스", lv: 8, row: 3, col: 8 }
    ],

    accessory: [
        { id: "a0", name: "동그란 안경", lv: 1, row: 4, col: 0 },
        { id: "a1", name: "리본", lv: 2, row: 4, col: 1 },
        { id: "a2", name: "베레모", lv: 2, row: 4, col: 2 },
        { id: "a3", name: "리본 캡모자", lv: 3, row: 4, col: 3 },
        { id: "a4", name: "헤드폰", lv: 4, row: 4, col: 4 },
        { id: "a5", name: "귀마개", lv: 4, row: 4, col: 5 },
        { id: "a6", name: "헤어핀", lv: 5, row: 4, col: 6 },
        { id: "a7", name: "꽃핀", lv: 5, row: 4, col: 7 },
        { id: "a8", name: "별핀", lv: 6, row: 4, col: 8 }
    ],

    pet: [
        { id: "q0", name: "잠자는 고양이", lv: 2 },
        { id: "q1", name: "졸린 강아지", lv: 4 },
        { id: "q2", name: "토끼", lv: 6 }
    ],

    mug: [
        { id: "m0", name: "꽃무늬 머그", lv: 1 },
        { id: "m1", name: "핑크 도트 컵", lv: 3 },
        { id: "m2", name: "블루 라인 머그", lv: 5 },
        { id: "m3", name: "코코아 머그", lv: 7 }
    ],

    desk: [
        { id: "k0", name: "원목 책상", lv: 1 },
        { id: "k1", name: "화이트 책상", lv: 4 },
        { id: "k2", name: "월넛 책상", lv: 8 }
    ]
};


/* =====================================
   15-1. 탭 구성
===================================== */

const ICON = {
    hair: '<path d="M12 4C7 4 5 8 5 13v4h14v-4c0-5-2-9-7-9zM9 13a3 3 0 0 0 6 0"/>',
    outfit: '<path d="M8 4L3 7l2 4 2-1v10h10V10l2 1 2-4-5-3a4 4 0 0 1-8 0z"/>',
    accessory: '<circle cx="7" cy="14" r="3.5"/><circle cx="17" cy="14" r="3.5"/><path d="M10.5 14h3M3.5 14L3 9M20.5 14L21 9"/>',
    pet: '<circle cx="7" cy="10" r="1.6"/><circle cx="12" cy="7" r="1.6"/><circle cx="17" cy="10" r="1.6"/><path d="M12 12c-3 0-5 3-5 5 0 1.5 1.5 2 3 1.5 1.5-.5 2.5-.5 4 0 1.5.5 3 0 3-1.5 0-2-2-5-5-5z"/>',
    mug: '<path d="M5 8h11v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10h2a2 2 0 0 1 0 5h-2"/>',
    desk: '<path d="M3 9h18M5 9v10M19 9v10M8 9v4h8V9"/>'
};

const TABS = {
    hair: {
        label: "헤어",
        cats: ["hair"],
        chips: ["전체", "긴머리", "단발", "묶음", "웨이브"]
    },
    outfit: {
        label: "의상",
        cats: ["outfit", "outer", "dress"],
        chips: ["전체", "상의", "아우터", "원피스"]
    },
    accessory: {
        label: "소품",
        cats: ["accessory"],
        chips: []
    },
    pet: {
        label: "반려동물",
        cats: ["pet"],
        chips: []
    },
    mug: {
        label: "머그컵",
        cats: ["mug"],
        chips: []
    },
    desk: {
        label: "책상",
        cats: ["desk"],
        chips: []
    }
};

const CHIP_CAT = {
    "상의": "outfit",
    "아우터": "outer",
    "원피스": "dress"
};

const ALWAYS_ON = ["hair", "outfit", "mug", "desk"];

const DEFAULT_EQUIP = {
    hair: "h0",
    outfit: "t1",
    outer: "none",
    dress: "none",
    accessory: "none",
    pet: "none",
    mug: "m0",
    desk: "k0"
};

let curChip = "전체";


/* =====================================
   15-2. 저장된 착용 정보 정리
===================================== */

(function normalizeEquip() {
    const stored = equip || {};
    equip = { ...DEFAULT_EQUIP };

    Object.keys(DEFAULT_EQUIP).forEach(cat => {
        if (stored[cat] === "none" && !ALWAYS_ON.includes(cat)) {
            equip[cat] = "none";
        } else if (LIB[cat].some(item => item.id === stored[cat])) {
            equip[cat] = stored[cat];
        }
    });

    saveAll();
})();


/* =====================================
   16. 이미지 경로
===================================== */

function hairSpriteStyle(item) {
    return `background-image:url("${item.file}");background-size:contain;background-repeat:no-repeat;background-position:center bottom;`;
}

function wardrobeSpriteStyle(item) {
    const x = (item.col / 9) * 100;
    const y = (item.row / 5) * 100;

    return `background-image:url('wardrobe-atlas.png');background-size:1000% 600%;background-position:${x}% ${y}%;`;
}

function wardrobeLayer(category, id, className, extraStyle = "") {
    const item = LIB[category].find(part => part.id === id);
    if (!item) return "";

    return `<div class="avatar-sprite ${className}" style="${wardrobeSpriteStyle(item)}${extraStyle}" aria-hidden="true"></div>`;
}

function accessoryLayerForAvatar(id) {
    const positions = {
        a0: "left:25%;top:22%;width:50%;height:29%;",
        a1: "left:56%;top:2%;width:39%;height:29%;",
        a2: "left:28%;top:1%;width:44%;height:29%;",
        a3: "left:28%;top:1%;width:44%;height:29%;",
        a4: "left:19%;top:0%;width:62%;height:34%;",
        a5: "left:20%;top:1%;width:60%;height:32%;",
        a6: "left:56%;top:18%;width:31%;height:23%;",
        a7: "left:55%;top:17%;width:31%;height:23%;",
        a8: "left:22%;top:18%;width:32%;height:22%;"
    };

    return wardrobeLayer(
        "accessory",
        id,
        "avatar-accessory",
        positions[id] || ""
    );
}


/* =====================================
   16-1. 아바타 조합
===================================== */

function avatarHTML(eq) {
    const hair = LIB.hair.find(item => item.id === eq.hair) || LIB.hair[0];

    const clothes = eq.dress !== "none"
        ? wardrobeLayer("dress", eq.dress, "avatar-dress")
        : wardrobeLayer("outfit", eq.outfit, "avatar-outfit");

    return `
        <div class="avatar-stage" role="img" aria-label="나만의 캐릭터">
            <div class="avatar-hair-base" style="${hairSpriteStyle(hair)}"></div>
            ${clothes}
            ${wardrobeLayer("outer", eq.outer, "avatar-outer")}
            ${accessoryLayerForAvatar(eq.accessory)}
        </div>
    `;
}


/* =====================================
   16-2. 방 일러스트
===================================== */

const ROOM_BACK = (() => {
    const cols = ["#C98F6A", "#8E6B54", "#D9C3A0", "#7F8F6B", "#A85F5A", "#E3CDB0"];

    let books = "";

    [112, 186, 256].forEach((base, r) => {
        let x = 72 + r * 4;

        for (let i = 0; x < 246; i++) {
            const w = 9 + (i * 7 + r * 3) % 7;
            const h = 38 + (i * 11 + r * 5) % 22;

            books += `<rect x="${x}" y="${base - h}" width="${w}" height="${h}" rx="1.5" fill="${cols[(i + r * 2) % 6]}"/>`;
            x += w + 1.5;
        }
    });

    let ivy = `<path d="M34 0Q60 60 40 120T70 250" stroke="#4F6B3E" stroke-width="3" fill="none"/>`;

    for (let i = 0; i < 14; i++) {
        const y = 14 + i * 17;
        const x = 34 + Math.sin(i * .9) * 18 + i * 2.2;

        ivy += `<ellipse cx="${x + (i % 2 ? 9 : -9)}" cy="${y}" rx="11" ry="6.5" fill="${i % 3 ? "#6F8A55" : "#5E7A47"}" transform="rotate(${i % 2 ? 30 : -30} ${x} ${y})"/>`;
    }

    const stars = [[560, 80], [640, 70], [655, 130], [575, 150], [620, 110]]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="#F6E7B8"/>`)
        .join("");

    return `<svg viewBox="0 0 800 400" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<defs>
<linearGradient id="rmWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6E4D3F"/><stop offset="1" stop-color="#93694F"/></linearGradient>
<linearGradient id="rmSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2B2858"/><stop offset="1" stop-color="#4B3F6E"/></linearGradient>
</defs>
<rect width="800" height="400" fill="url(#rmWall)"/>
<ellipse cx="400" cy="200" rx="260" ry="190" fill="#FFD9A0" opacity=".16"/>

<rect x="62" y="38" width="200" height="226" rx="6" fill="#4E3326"/>
<rect x="70" y="46" width="184" height="210" fill="#3C2A20"/>
${books}
<rect x="66" y="112" width="192" height="6" fill="#6B4A36"/>
<rect x="66" y="186" width="192" height="6" fill="#6B4A36"/>
<rect x="62" y="256" width="200" height="10" fill="#6B4A36"/>
${ivy}

<rect x="300" y="125" width="200" height="200" rx="46" fill="#9C6F4B"/>
<rect x="316" y="141" width="168" height="170" rx="32" fill="#B58A63"/>

<path d="M492 20Q530 130 512 262L552 262L552 20Z" fill="#EBDACB"/>
<path d="M700 20Q662 130 680 262L640 262L640 20Z" fill="#EBDACB"/>
<rect x="540" y="48" width="112" height="202" fill="url(#rmSky)"/>
<circle cx="596" cy="104" r="17" fill="#F4E3B0"/>
<circle cx="605" cy="97" r="15" fill="#34305F"/>
${stars}
<path d="M545 250l14-38 14 38zM610 250l12-30 12 30z" fill="#1E1A3A"/>
<rect x="540" y="48" width="112" height="202" fill="none" stroke="#EADFCB" stroke-width="7"/>
<path d="M596 48V250M540 150H652" stroke="#EADFCB" stroke-width="5"/>
<rect x="500" y="250" width="270" height="12" rx="3" fill="#EADFCB"/>

<path d="M726 250q-14-10-10-32q4-12 10-12t10 12q4 22-10 32z" fill="#E9F0EE" opacity=".8"/>
<path d="M726 208V170M726 200l-18-24M726 196l16-30" stroke="#6F8A55" stroke-width="2.5" fill="none"/>
<g fill="#FFF3F0">
<circle cx="726" cy="166" r="9"/>
<circle cx="706" cy="174" r="8"/>
<circle cx="744" cy="162" r="8"/>
</g>
<g fill="#F4C8B5">
<circle cx="726" cy="166" r="3"/>
<circle cx="706" cy="174" r="3"/>
<circle cx="744" cy="162" r="3"/>
</g>
</svg>`;
})();


/* =====================================
   16-3. 책상
===================================== */

const DESKS = {
    k0: { top: "#B98456", front: "#9C6F47", shade: "#FCE8B6" },
    k1: { top: "#EDE0CC", front: "#D6C4A8", shade: "#D3E6CF" },
    k2: { top: "#7A5238", front: "#5E3D29", shade: "#F2C9CE" }
};

function deskArt(id) {
    const d = DESKS[id] || DESKS.k0;

    return `
<rect x="0" y="312" width="800" height="88" fill="${d.front}"/>
<rect x="0" y="300" width="800" height="14" fill="${d.top}"/>
<rect x="0" y="312" width="800" height="3" fill="#00000026"/>
<ellipse cx="120" cy="215" rx="95" ry="85" fill="#FFE3A3" opacity=".18"/>
<ellipse cx="120" cy="299" rx="28" ry="6" fill="#7A5A3A"/>
<rect x="116" y="225" width="8" height="74" fill="#8B6A45"/>
<path d="M78 222Q80 168 120 158Q160 168 162 222Q150 230 138 222Q129 230 120 222Q111 230 102 222Q90 230 78 222Z" fill="${d.shade}"/>
<ellipse cx="104" cy="186" rx="9" ry="16" fill="#fff" opacity=".35"/>`;
}


/* =====================================
   16-4. 반려동물
===================================== */

function petArt(id) {
    const closed = (x1, x2, y) =>
        `<path d="M${x1} ${y}q4 4 8 0M${x2} ${y}q4 4 8 0" stroke="#5A3D2E" stroke-width="2" fill="none" stroke-linecap="round"/>`;

    const pets = {
        q0: `
<ellipse cx="250" cy="300" rx="62" ry="5" fill="#00000022"/>
<path d="M305 288q22-6 18 12" stroke="#E3A66B" stroke-width="9" fill="none" stroke-linecap="round"/>
<ellipse cx="250" cy="277" rx="55" ry="23" fill="#F7ECDD"/>
<ellipse cx="262" cy="266" rx="22" ry="11" fill="#E3A66B"/>
<circle cx="205" cy="280" r="20" fill="#F7ECDD"/>
<path d="M190 266L194 248L206 260ZM216 262L224 248L226 268Z" fill="#F7ECDD"/>
<path d="M193 268q8-10 18-4q-6 8-18 4z" fill="#E3A66B"/>
${closed(197, 211, 281)}
<circle cx="208" cy="287" r="1.8" fill="#E79A9A"/>`,

        q1: `
<ellipse cx="250" cy="300" rx="62" ry="5" fill="#00000022"/>
<path d="M298 284q14-8 14-24" stroke="#C99A6B" stroke-width="7" fill="none" stroke-linecap="round"/>
<ellipse cx="250" cy="278" rx="50" ry="22" fill="#E2BC92"/>
<ellipse cx="260" cy="268" rx="16" ry="9" fill="#B98458"/>
<circle cx="206" cy="282" r="19" fill="#E2BC92"/>
<ellipse cx="190" cy="278" rx="7" ry="14" fill="#B98458"/>
<ellipse cx="222" cy="278" rx="7" ry="14" fill="#B98458"/>
<ellipse cx="206" cy="290" rx="10" ry="6.5" fill="#F3DEC4"/>
${closed(197, 207, 280)}
<ellipse cx="206" cy="288" rx="4" ry="3" fill="#4A3226"/>`,

        q2: `
<ellipse cx="250" cy="300" rx="38" ry="5" fill="#00000022"/>
<circle cx="278" cy="290" r="7" fill="#fff"/>
<ellipse cx="250" cy="280" rx="28" ry="20" fill="#F8F4EC"/>
<ellipse cx="243" cy="224" rx="5.5" ry="18" fill="#F8F4EC"/>
<ellipse cx="258" cy="224" rx="5.5" ry="18" fill="#F8F4EC"/>
<ellipse cx="243" cy="226" rx="2.5" ry="11" fill="#F2C3C3"/>
<ellipse cx="258" cy="226" rx="2.5" ry="11" fill="#F2C3C3"/>
<circle cx="250" cy="252" r="18" fill="#F8F4EC"/>
<circle cx="244" cy="251" r="2" fill="#4A3226"/>
<circle cx="256" cy="251" r="2" fill="#4A3226"/>
<circle cx="250" cy="257" r="1.8" fill="#E79A9A"/>
<ellipse cx="238" cy="258" rx="4" ry="2.5" fill="#F2C3C3" opacity=".7"/>
<ellipse cx="262" cy="258" rx="4" ry="2.5" fill="#F2C3C3" opacity=".7"/>`
    };

    return `<g transform="translate(-22 0)">${pets[id] || ""}</g>`;
}


/* =====================================
   16-5. 머그컵
===================================== */

function mugArt(id) {
    const body = {
        m0: "#F9EFE2",
        m1: "#F3C9D0",
        m2: "#DCE6EE",
        m3: "#8B5A3C"
    }[id] || "#F9EFE2";

    let deco = "";

    if (id === "m0") {
        deco = `<circle cx="555" cy="283" r="9" fill="#F4B391"/><circle cx="555" cy="283" r="3.2" fill="#F9E3A1"/>`;
    }

    if (id === "m1") {
        deco = [[544, 276], [556, 283], [566, 275], [548, 291], [564, 290]]
            .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#fff"/>`)
            .join("");
    }

    if (id === "m2") {
        deco = `<rect x="535" y="272" width="40" height="4" fill="#7FA0BF"/><rect x="535" y="284" width="40" height="4" fill="#7FA0BF"/>`;
    }

    const drink = id === "m3" ? "#5A3A28" : "#A9744F";

    const marshmallow = id === "m3"
        ? `<rect x="545" y="254" width="11" height="9" rx="3" fill="#fff"/><rect x="556" y="256" width="10" height="8" rx="3" fill="#FFF5EA"/>`
        : "";

    return `
<ellipse cx="555" cy="300" rx="31" ry="5" fill="#EAD9C6"/>
<path d="M575 270h4a8 8 0 0 1 0 17h-5" stroke="${body}" stroke-width="5" fill="none"/>
<rect x="535" y="262" width="40" height="38" rx="9" fill="${body}"/>
${deco}
<ellipse cx="555" cy="263" rx="20" ry="4.5" fill="${drink}"/>
${marshmallow}
<path class="steam" d="M547 250q-6-8 0-14q6-6 0-14M562 252q-6-8 0-14q6-6 0-14" stroke="#fff" stroke-width="2.5" fill="none" opacity=".6" stroke-linecap="round"/>`;
}


/* =====================================
   16-6. 방 앞쪽 장면
===================================== */

function roomFront(eq) {
    const book = `
<rect x="14" y="282" width="72" height="18" rx="2" fill="#8B5E4A"/>
<rect x="22" y="264" width="62" height="18" rx="2" fill="#C9A77C"/>
<rect x="10" y="246" width="66" height="18" rx="2" fill="#6F8266"/>
<path d="M400 296Q360 284 316 292L318 318Q360 310 400 320Z" fill="#FBF3E2" stroke="#B59675" stroke-width="2"/>
<path d="M400 296Q440 284 484 292L482 318Q440 310 400 320Z" fill="#FBF3E2" stroke="#B59675" stroke-width="2"/>
<path d="M332 300Q362 296 388 302M334 307Q362 303 388 309M412 302Q438 296 468 300M412 309Q438 303 468 307" stroke="#CDB898" stroke-width="1.6" fill="none"/>
<path d="M432 298l36-16" stroke="#6B4A3A" stroke-width="3.5" stroke-linecap="round"/>`;

    return `<svg viewBox="0 0 800 400" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
${deskArt(eq.desk)}
${book}
${petArt(eq.pet)}
${mugArt(eq.mug)}
</svg>`;
}


/* =====================================
   16-7. 아이템 카드 미리보기
===================================== */

function itemPreview(cat, item) {
    if (cat === "hair") {
        return `<img class="hair-preview-image" src="${item.file}" alt="${item.name}" loading="lazy">`;
    }

    if (["outfit", "outer", "dress", "accessory"].includes(cat)) {
        return `<div class="item-sprite wardrobe-preview" style="${wardrobeSpriteStyle(item)}"></div>`;
    }

    const view = {
        pet: "140 205 170 110",
        mug: "500 225 110 90",
        desk: "10 140 270 180"
    }[cat];

    const ground = cat === "desk"
        ? ""
        : `<rect x="0" y="300" width="800" height="100" fill="${(DESKS[equip.desk] || DESKS.k0).top}"/>`;

    const art = { pet: petArt, mug: mugArt, desk: deskArt }[cat](item.id);

    return `<svg viewBox="${view}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${ground}${art}</svg>`;
}


/* =====================================
   17. 꾸미기 화면 출력
===================================== */

function shopItems() {
    const tab = TABS[curTab];
    let cats = tab.cats;

    if (curTab === "outfit" && CHIP_CAT[curChip]) {
        cats = [CHIP_CAT[curChip]];
    }

    let items = cats.flatMap(cat =>
        LIB[cat].map(item => ({ ...item, cat }))
    );

    if (curTab === "hair" && curChip !== "전체") {
        items = items.filter(item => item.tags.includes(curChip));
    }

    return items;
}

function renderRoom() {
    const avatar = $("sceneBox");
    if (!avatar) return;

    $("roomBack").innerHTML = ROOM_BACK;
    avatar.innerHTML = avatarHTML(equip);
    $("roomFront").innerHTML = roomFront(equip);
}

function renderShop() {
    if (!$("itemGrid")) return;

    const L = getLevel();

    renderRoom();

    $("shopTabs").innerHTML = Object.keys(TABS).map(key =>
        `<button class="tab${key === curTab ? " on" : ""}" data-c="${key}">
            <svg viewBox="0 0 24 24" aria-hidden="true">${ICON[key]}</svg>
            <span>${TABS[key].label}</span>
        </button>`
    ).join("");

    $("shopTitle").textContent = TABS[curTab].label;

    $("chipRow").innerHTML = TABS[curTab].chips.map(chip =>
        `<button class="chip${chip === curChip ? " on" : ""}" data-chip="${chip}">${chip}</button>`
    ).join("");

    $("itemGrid").innerHTML = shopItems().map(item => {
        const unlocked = L >= item.lv;
        const on = equip[item.cat] === item.id;
        const light = ["pet", "mug", "desk"].includes(item.cat) ? " light" : "";

        return `
            <button class="item-card${unlocked ? "" : " locked"}${on ? " on" : ""}" data-cat="${item.cat}" data-id="${item.id}">
                <div class="item-image${light}">
                    ${itemPreview(item.cat, item)}
                    ${unlocked ? "" : `<span class="locked-label">🔒 Lv.${item.lv}</span>`}
                </div>
                <div class="item-name">${item.name}</div>
                <div class="item-price">${unlocked ? (on ? "착용 중" : "바꾸기") : `Lv.${item.lv}에 열림`}</div>
            </button>
        `;
    }).join("");

    const collection = $("collectionList");

    if (collection) {
        collection.innerHTML = Object.values(LIB).flat()
            .filter(item => item.lv <= L)
            .map(item => `<span class="collection-tag">✦ ${item.name}</span>`)
            .join("");
    }
}


/* =====================================
   17-1. 선택 이벤트
===================================== */

function selectItem(item) {
    if (getLevel() < item.lv) {
        toast(`Lv.${item.lv}이 되면 열려요 🔒`);
        return;
    }

    const cat = item.cat;

    if (equip[cat] === item.id) {
        if (ALWAYS_ON.includes(cat)) return;
        equip[cat] = "none";
    } else {
        equip[cat] = item.id;

        if (cat === "outfit") {
            equip.dress = "none";
        }
    }

    saveAll();
    renderShop();
}

document.addEventListener("click", e => {
    const tab = e.target.closest("#shopTabs .tab");

    if (tab) {
        curTab = tab.dataset.c;
        curChip = "전체";
        renderShop();
        return;
    }

    const chip = e.target.closest("#chipRow .chip");

    if (chip) {
        curChip = chip.dataset.chip;
        renderShop();
        return;
    }

    const card = e.target.closest("#itemGrid .item-card");
    if (!card) return;

    const item = shopItems().find(part =>
        part.cat === card.dataset.cat && part.id === card.dataset.id
    );

    if (item) selectItem(item);
});


/* =====================================
   17-2. 전체보기
===================================== */

const roomModal = $("roomModal");

$("roomZoom").addEventListener("click", () => {
    const big = $("roomBig");

    big.innerHTML = $("roomScene").innerHTML;
    big.querySelector(".room-zoom")?.remove();
    big.querySelector("#sceneBox")?.removeAttribute("id");

    roomModal.classList.add("show");
});

$("closeRoom").addEventListener("click", () =>
    roomModal.classList.remove("show")
);

roomModal.addEventListener("click", e => {
    if (e.target === roomModal) {
        roomModal.classList.remove("show");
    }
});

document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
        roomModal.classList.remove("show");
    }
});


/* =====================================
   18. 홈 화면 통계
===================================== */

function updateAll() {
    const diaryCount = Object.values(diaries).filter(data =>
        Object.values(data).some(value => String(value).trim())
    ).length;

    const answerCount = Object.values(answers).reduce(
        (sum, day) => sum + Object.keys(day).length,
        0
    );

    $("diaryCount").textContent = diaryCount + "일";
    $("answerCount").textContent = answerCount + "개";
    $("goalCount").textContent = goals.length + "개";

    updatePoints();
    updateNickname();
    updateBubbleStatus();
}


/* =====================================
   19. 처음 실행
===================================== */

function initialize() {
    updateAll();
    loadDiary();
    renderCalendar();
    renderGoals();
    renderShop();
}

initialize();

})();
