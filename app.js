/* ===================================
   FitCoach Pro — app.js
   Complete application logic
   =================================== */

// ============ STATE ============
const state = {
    profile: null,
    bmi: null,
    currentDay: 0,
    schedule: {},    // { 0: [{name,sets,reps,cat,rest,cals,done}] ... }
    tasks: [],       // [{id,name,cat,time,done}]
    taskFilter: 'all',
    reminders: [],   // [{id,title,time,cat,repeat,msg,on}]
    notifPerm: false,
    chatCount: 0,
    tipCount: 0,
    reminderIntervalId: null
};

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const CAT_EMOJIS = { strength: '💪', cardio: '❤️', flexibility: '🧘', hiit: '⚡', core: '🎯' };
const REM_EMOJIS = { workout: '🏋️', meal: '🥗', water: '💧', meditation: '🧘', sleep: '😴', custom: '📝' };

// ============ PERSISTENCE ============
function save(key, data) { try { localStorage.setItem('fc_' + key, JSON.stringify(data)); } catch (e) { } }
function load(key, def) { try { const d = localStorage.getItem('fc_' + key); return d ? JSON.parse(d) : def; } catch (e) { return def; } }

function loadAll() {
    state.profile = load('profile', null);
    state.bmi = load('bmi', null);
    state.schedule = load('schedule', {});
    state.tasks = load('tasks', []);
    state.reminders = load('reminders', []);
    state.chatCount = load('chatCount', 0);
    state.tipCount = load('tipCount', 0);
}

// ============ TOAST ============
function toast(icon, title, msg, type = 'info') {
    const c = document.getElementById('toastContainer');
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.innerHTML = `<div class="toast-icon">${icon}</div><div class="toast-content"><strong>${title}</strong><span>${msg}</span></div>`;
    c.appendChild(t);
    setTimeout(() => { t.classList.add('fadeout'); setTimeout(() => t.remove(), 400); }, 3500);
}

// ============ NAVIGATION ============
const navItems = document.querySelectorAll('.nav-item');
navItems.forEach(item => {
    item.addEventListener('click', e => {
        e.preventDefault();
        const sec = item.dataset.section;
        navItems.forEach(n => n.classList.remove('active'));
        item.classList.add('active');
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        document.getElementById('page-' + sec).classList.add('active');
        // close sidebar on mobile
        document.getElementById('sidebar').classList.remove('open');
        if (sec === 'exercise') renderExercisePage();
        if (sec === 'tasks') renderTasks();
        if (sec === 'reminders') renderReminders();
        if (sec === 'dashboard') renderDashboard();
    });
});

const hamburger = document.getElementById('hamburger');
hamburger.addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
});

// ============ GREETING ============
function setupGreeting() {
    const hr = new Date().getHours();
    const g = hr < 12 ? 'Morning ☀️' : hr < 17 ? 'Afternoon 🌤️' : 'Evening 🌙';
    document.getElementById('greetingTime').textContent = g;
    const now = new Date();
    document.getElementById('headerDate').textContent =
        now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}

// ============ PROFILE ============
function applyProfile(p) {
    document.getElementById('userNameSidebar').textContent = p.name || 'Athlete';
    document.getElementById('userLevelSidebar').textContent = ({ lose: 'Weight Loss', gain: 'Muscle Builder', maintain: 'Maintenance', endurance: 'Endurance' })[p.goal] || 'Beginner';
    document.getElementById('greetingName').textContent = p.name || 'Athlete';
    document.getElementById('userAvatarSidebar').textContent = p.gender === 'female' ? '👩' : '🧑';
}

document.getElementById('saveProfile').addEventListener('click', () => {
    const name = document.getElementById('profileName').value.trim() || 'Athlete';
    const age = parseInt(document.getElementById('profileAge').value) || 25;
    const gender = document.getElementById('profileGender').value;
    const goal = document.getElementById('profileGoal').value;
    state.profile = { name, age, gender, goal };
    save('profile', state.profile);
    document.getElementById('setupCard').classList.add('hidden');
    document.getElementById('statsGrid').classList.remove('hidden');
    document.getElementById('dashboardGrid').classList.remove('hidden');
    applyProfile(state.profile);
    renderDashboard();
    toast('🎉', 'Welcome aboard!', `Let's crush your goals, ${name}!`, 'success');
});

// ============ DASHBOARD RENDER ============
function renderDashboard() {
    if (!state.profile) return;
    setupGreeting();

    // BMI badge
    if (state.bmi) {
        document.getElementById('dashBMI').textContent = state.bmi.toFixed(1);
        const cat = getBMICategory(state.bmi);
        document.getElementById('dashBMIBadge').textContent = cat.label;
        document.getElementById('dashBMIBadge').className = 'stat-badge ' + (cat.label === 'Normal' ? 'good' : '');
    }

    // Tasks
    const done = state.tasks.filter(t => t.done).length;
    const total = state.tasks.length;
    document.getElementById('dashTasks').textContent = `${done}/${total}`;
    document.getElementById('dashTaskBadge').textContent = total ? `${Math.round(done / total * 100)}% Done` : 'No tasks';

    // Today's workout
    const dayIdx = (new Date().getDay() + 6) % 7;
    const exs = state.schedule[dayIdx] || [];
    const list = document.getElementById('todayWorkout');
    if (exs.length === 0) {
        list.innerHTML = '<div style="color:var(--text2);font-size:.88rem;text-align:center;padding:20px 0">🌴 Rest Day or no workout set. <br><a href="#" onclick="document.querySelector(\'[data-section=exercise]\').click();return false" style="color:var(--accent2)">Add exercises →</a></div>';
    } else {
        list.innerHTML = exs.map(ex => `
      <div class="today-ex-item">
        <span class="today-ex-cat">${CAT_EMOJIS[ex.cat] || '🏃'}</span>
        <span class="today-ex-name">${ex.name}</span>
        <span class="today-ex-detail">${ex.sets}×${ex.reps}</span>
      </div>`).join('');
    }

    // Workouts this week
    let weekCount = 0;
    for (let i = 0; i < 7; i++) { if ((state.schedule[i] || []).length > 0) weekCount++; }
    document.getElementById('dashWorkouts').textContent = weekCount;

    // Trainer tip
    refreshTip();
}

// ============ COACH TIPS ============
const TIPS = [
    "💧 Drink at least 8 glasses of water daily — hydration boosts performance by up to 20%!",
    "😴 Sleep is your secret weapon. Aim for 7–9 hours to maximize muscle recovery.",
    "🥗 Eat protein within 30 minutes after your workout to accelerate muscle repair.",
    "🔥 HIIT training burns more calories in less time than steady-state cardio.",
    "🧘 5 minutes of daily stretching reduces injury risk significantly.",
    "📊 Track your workouts — people who write down their exercises are 40% more consistent.",
    "🌅 Morning workouts boost metabolism and energy for the entire day.",
    "💪 Progressive overload is the key to long-term strength gains — increase weights gradually.",
    "🍌 Bananas are the perfect pre-workout snack — quick energy and potassium!",
    "🧠 Mental fitness matters too. Try 5 minutes of meditation before bed.",
    "⏰ Consistency beats intensity. 30 min daily tops 3 hrs once a week.",
    "🏃 Walking 10,000 steps a day burns roughly 400–500 extra calories.",
    "🥩 Adults need ~0.8g protein per kg body weight — active people need 1.2–2g.",
    "🛡️ Warming up for 5 minutes prevents 80% of common workout injuries.",
    "📸 Take weekly progress photos — visual proof keeps you motivated!",
];

let tipIdx = Math.floor(Math.random() * TIPS.length);
function refreshTip() {
    tipIdx = (tipIdx + 1) % TIPS.length;
    const el = document.getElementById('dashTipText');
    if (el) el.textContent = TIPS[tipIdx];
}
document.getElementById('refreshTip').addEventListener('click', refreshTip);

// ============ BMI CALCULATOR ============
let bmiUnit = 'metric';
let bmiGender = 'male';

const metricBtn = document.getElementById('metricBtn');
const imperialBtn = document.getElementById('imperialBtn');
metricBtn.addEventListener('click', () => { bmiUnit = 'metric'; metricBtn.classList.add('active'); imperialBtn.classList.remove('active'); document.getElementById('heightMetricGroup').classList.remove('hidden'); document.getElementById('heightImperialGroup').classList.add('hidden'); document.getElementById('weightUnit').textContent = 'kg'; });
imperialBtn.addEventListener('click', () => { bmiUnit = 'imperial'; imperialBtn.classList.add('active'); metricBtn.classList.remove('active'); document.getElementById('heightMetricGroup').classList.add('hidden'); document.getElementById('heightImperialGroup').classList.remove('hidden'); document.getElementById('weightUnit').textContent = 'lbs'; });

document.querySelectorAll('.gender-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.gender-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        bmiGender = btn.dataset.gender;
    });
});

// Sync sliders ↔ inputs
const bmiWeight = document.getElementById('bmiWeight');
const bmiWeightSlider = document.getElementById('bmiWeightSlider');
const bmiHeight = document.getElementById('bmiHeight');
const bmiHeightSlider = document.getElementById('bmiHeightSlider');
bmiWeight.addEventListener('input', () => bmiWeightSlider.value = bmiWeight.value);
bmiWeightSlider.addEventListener('input', () => bmiWeight.value = bmiWeightSlider.value);
bmiHeight.addEventListener('input', () => bmiHeightSlider.value = bmiHeight.value);
bmiHeightSlider.addEventListener('input', () => bmiHeight.value = bmiHeightSlider.value);

document.getElementById('calculateBMI').addEventListener('click', calculateBMI);
bmiWeight.addEventListener('keydown', e => { if (e.key === 'Enter') calculateBMI(); });
bmiHeight.addEventListener('keydown', e => { if (e.key === 'Enter') calculateBMI(); });

function calculateBMI() {
    let weightKg, heightM;
    if (bmiUnit === 'metric') {
        weightKg = parseFloat(bmiWeight.value);
        const hcm = parseFloat(bmiHeight.value);
        if (!weightKg || !hcm) { toast('⚠️', 'Missing Data', 'Please enter weight and height.', 'warning'); return; }
        heightM = hcm / 100;
    } else {
        const wlbs = parseFloat(bmiWeight.value);
        const hft = parseFloat(document.getElementById('bmiHeightFt').value) || 0;
        const hin = parseFloat(document.getElementById('bmiHeightIn').value) || 0;
        if (!wlbs || (!hft && !hin)) { toast('⚠️', 'Missing Data', 'Please enter weight and height.', 'warning'); return; }
        weightKg = wlbs * 0.453592;
        heightM = (hft * 12 + hin) * 0.0254;
    }
    const bmi = weightKg / (heightM * heightM);
    state.bmi = bmi;
    save('bmi', bmi);
    renderBMIResult(bmi, heightM);
}

function getBMICategory(bmi) {
    if (bmi < 18.5) return { label: 'Underweight', color: '#00d4ff', advice: 'You may be underweight. Focus on nutritious, calorie-dense foods and strength training to build healthy mass.' };
    if (bmi < 25) return { label: 'Normal', color: '#00ff88', advice: 'Great job! Your BMI is in the healthy range. Keep up your balanced diet and regular exercise routine.' };
    if (bmi < 30) return { label: 'Overweight', color: '#ffcc00', advice: 'You are slightly above the healthy range. Consider reducing caloric intake and increasing cardio exercise.' };
    return { label: 'Obese', color: '#ff4444', advice: 'Your BMI indicates obesity, which increases health risks. Please consult a doctor and consider a structured diet and exercise plan.' };
}

function renderBMIResult(bmi, heightM) {
    const cat = getBMICategory(bmi);
    document.getElementById('bmiScore').textContent = bmi.toFixed(1);
    document.getElementById('bmiCategory').textContent = cat.label;
    document.getElementById('bmiCategory').style.color = cat.color;
    document.getElementById('bmiAdvice').textContent = cat.advice;

    // Highlight correct scale bar
    document.querySelectorAll('.scale-bar').forEach(bar => {
        bar.classList.toggle('active', bar.dataset.cat === cat.label);
    });

    // Ideal weight
    const minKg = 18.5 * heightM * heightM;
    const maxKg = 24.9 * heightM * heightM;
    document.getElementById('idealWeightText').textContent =
        `${minKg.toFixed(1)} kg – ${maxKg.toFixed(1)} kg  (${(minKg * 2.205).toFixed(1)} – ${(maxKg * 2.205).toFixed(1)} lbs)`;
    document.getElementById('idealWeightBox').classList.remove('hidden');

    drawBMIGauge(bmi, cat.color);
    renderDashboard();
}

function drawBMIGauge(bmi, color) {
    const canvas = document.getElementById('bmiGaugeCanvas');
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H - 20;
    const r = 100;
    const startA = Math.PI, endA = 0;

    // Track
    ctx.beginPath();
    ctx.arc(cx, cy, r, startA, endA);
    ctx.strokeStyle = '#1e1e3f';
    ctx.lineWidth = 20;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Colored gradient arc
    const grad = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
    grad.addColorStop(0, '#00d4ff');
    grad.addColorStop(0.3, '#00ff88');
    grad.addColorStop(0.6, '#ffcc00');
    grad.addColorStop(0.85, '#ff6600');
    grad.addColorStop(1, '#ff0044');
    ctx.beginPath();
    ctx.arc(cx, cy, r, startA, endA);
    ctx.strokeStyle = grad;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 20;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Needle angle: 10=leftmost, 40=rightmost
    const pct = Math.min(Math.max((bmi - 10) / 30, 0), 1);
    const angle = Math.PI + pct * Math.PI;
    const nx = cx + (r - 5) * Math.cos(angle);
    const ny = cy + (r - 5) * Math.sin(angle);

    // Glow
    ctx.shadowBlur = 12;
    ctx.shadowColor = color;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(nx, ny);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Center dot
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();

    // Labels
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px Inter';
    ctx.textAlign = 'center';
    ctx.fillText('Under', cx - r - 10, cy + 18);
    ctx.fillText('Normal', cx - r / 2 + 10, cy - r * 0.8);
    ctx.fillText('Over', cx + r / 2 - 10, cy - r * 0.8);
    ctx.fillText('Obese', cx + r + 10, cy + 18);
}

// ============ EXERCISE PLAN ============
function renderExercisePage() {
    renderDayTabs();
    renderExerciseList();
}

function renderDayTabs() {
    const tabs = document.getElementById('dayTabs');
    tabs.innerHTML = '';
    DAYS.forEach((day, i) => {
        const btn = document.createElement('button');
        btn.className = 'day-tab' + (i === state.currentDay ? ' active' : '') + ((state.schedule[i] || []).length === 0 ? ' rest' : '');
        btn.textContent = day.slice(0, 3);
        btn.addEventListener('click', () => { state.currentDay = i; renderDayTabs(); renderExerciseList(); });
        tabs.appendChild(btn);
    });
}

function renderExerciseList() {
    const exs = state.schedule[state.currentDay] || [];
    document.getElementById('selectedDayTitle').textContent = DAYS[state.currentDay];
    const badge = document.getElementById('workoutDayBadge');
    if (exs.length === 0) { badge.textContent = 'Rest Day'; badge.className = 'workout-day-badge rest'; }
    else { badge.textContent = `${exs.length} Exercises`; badge.className = 'workout-day-badge'; }

    const list = document.getElementById('exerciseList');
    if (exs.length === 0) {
        list.innerHTML = '<div style="text-align:center;color:var(--text2);padding:30px 0;font-size:.9rem">No exercises yet. Add one below!</div>';
        return;
    }
    list.innerHTML = exs.map((ex, i) => `
    <div class="exercise-item ${ex.done ? 'done' : ''}" data-idx="${i}">
      <span class="ex-cat-badge">${CAT_EMOJIS[ex.cat] || '🏋️'}</span>
      <div class="ex-info">
        <div class="ex-name">${ex.name}</div>
        <div class="ex-meta">
          <span>${ex.sets} sets</span>
          <span>${ex.reps}</span>
          ${ex.rest ? `<span>Rest: ${ex.rest}s</span>` : ''}
          ${ex.cals ? `<span class="ex-cals">~${ex.cals} cal</span>` : ''}
        </div>
      </div>
      <div class="ex-actions">
        <button class="ex-btn done-btn ${ex.done ? 'active' : ''}" title="${ex.done ? 'Mark undone' : 'Mark done'}" data-idx="${i}">✓</button>
        <button class="ex-btn timer-btn" title="Start timer" data-idx="${i}">⏱</button>
        <button class="ex-btn del-btn" title="Delete" data-idx="${i}">🗑</button>
      </div>
    </div>`).join('');

    list.querySelectorAll('.done-btn').forEach(b => b.addEventListener('click', () => toggleExDone(+b.dataset.idx)));
    list.querySelectorAll('.del-btn').forEach(b => b.addEventListener('click', () => deleteEx(+b.dataset.idx)));
    list.querySelectorAll('.timer-btn').forEach(b => b.addEventListener('click', () => openTimer(exs[+b.dataset.idx].name)));
}

function toggleExDone(i) {
    if (!state.schedule[state.currentDay]) return;
    state.schedule[state.currentDay][i].done = !state.schedule[state.currentDay][i].done;
    save('schedule', state.schedule);
    renderExerciseList();
}
function deleteEx(i) {
    state.schedule[state.currentDay].splice(i, 1);
    save('schedule', state.schedule);
    renderDayTabs();
    renderExerciseList();
    toast('🗑️', 'Removed', 'Exercise deleted.', 'info');
}

document.getElementById('addExerciseBtn').addEventListener('click', () => {
    document.getElementById('addExercisePanel').classList.remove('hidden');
});
document.getElementById('cancelExercise').addEventListener('click', () => {
    document.getElementById('addExercisePanel').classList.add('hidden');
    clearExForm();
});
document.getElementById('saveExercise').addEventListener('click', () => {
    const name = document.getElementById('exName').value.trim();
    if (!name) { toast('⚠️', 'Missing', 'Please enter an exercise name.', 'warning'); return; }
    const ex = {
        name,
        sets: document.getElementById('exSets').value || '3',
        reps: document.getElementById('exReps').value || '10 reps',
        cat: document.getElementById('exCategory').value,
        rest: document.getElementById('exRest').value || '60',
        cals: document.getElementById('exCalories').value || '',
        done: false
    };
    if (!state.schedule[state.currentDay]) state.schedule[state.currentDay] = [];
    state.schedule[state.currentDay].push(ex);
    save('schedule', state.schedule);
    clearExForm();
    document.getElementById('addExercisePanel').classList.add('hidden');
    renderDayTabs();
    renderExerciseList();
    toast('💪', 'Exercise Added', `${name} added to ${DAYS[state.currentDay]}!`, 'success');
});
function clearExForm() {
    ['exName', 'exSets', 'exReps', 'exRest', 'exCalories'].forEach(id => document.getElementById(id).value = '');
}

// Auto-generate plan
const AUTO_PLANS = {
    lose: [
        [{ name: 'Jumping Jacks', sets: '3', reps: '30 reps', cat: 'cardio', rest: '30', cals: '40' }, { name: 'Burpees', sets: '3', reps: '15 reps', cat: 'hiit', rest: '45', cals: '60' }, { name: 'Mountain Climbers', sets: '3', reps: '30 reps', cat: 'cardio', rest: '30', cals: '50' }],
        [{ name: 'Push-ups', sets: '4', reps: '15 reps', cat: 'strength', rest: '60', cals: '45' }, { name: 'Dumbbell Rows', sets: '3', reps: '12 reps', cat: 'strength', rest: '60', cals: '40' }, { name: 'Plank', sets: '3', reps: '45 sec', cat: 'core', rest: '30', cals: '20' }],
        [], // rest
        [{ name: 'Jump Rope', sets: '1', reps: '15 min', cat: 'cardio', rest: '0', cals: '180' }, { name: 'Squat Jumps', sets: '3', reps: '20 reps', cat: 'hiit', rest: '45', cals: '70' }],
        [{ name: 'Lunges', sets: '3', reps: '12 each leg', cat: 'strength', rest: '60', cals: '55' }, { name: 'Glute Bridge', sets: '3', reps: '15 reps', cat: 'strength', rest: '45', cals: '30' }, { name: 'Side Plank', sets: '2', reps: '30 sec each', cat: 'core', rest: '30', cals: '20' }],
        [{ name: 'Yoga Flow', sets: '1', reps: '20 min', cat: 'flexibility', rest: '0', cals: '80' }],
        [],
    ],
    gain: [
        [{ name: 'Bench Press', sets: '4', reps: '8 reps', cat: 'strength', rest: '90', cals: '60' }, { name: 'Incline Dumbbell Press', sets: '3', reps: '10 reps', cat: 'strength', rest: '75', cals: '50' }, { name: 'Cable Flyes', sets: '3', reps: '12 reps', cat: 'strength', rest: '60', cals: '35' }],
        [{ name: 'Deadlifts', sets: '4', reps: '6 reps', cat: 'strength', rest: '120', cals: '80' }, { name: 'Barbell Rows', sets: '4', reps: '8 reps', cat: 'strength', rest: '90', cals: '65' }, { name: 'Pull-ups', sets: '3', reps: '8 reps', cat: 'strength', rest: '75', cals: '50' }],
        [{ name: 'Overhead Press', sets: '4', reps: '8 reps', cat: 'strength', rest: '90', cals: '55' }, { name: 'Lateral Raises', sets: '3', reps: '15 reps', cat: 'strength', rest: '60', cals: '30' }],
        [], // rest
        [{ name: 'Squats', sets: '4', reps: '8 reps', cat: 'strength', rest: '120', cals: '90' }, { name: 'Leg Press', sets: '3', reps: '10 reps', cat: 'strength', rest: '90', cals: '70' }, { name: 'Calf Raises', sets: '4', reps: '15 reps', cat: 'strength', rest: '45', cals: '30' }],
        [{ name: 'Bicep Curls', sets: '4', reps: '10 reps', cat: 'strength', rest: '60', cals: '35' }, { name: 'Tricep Pushdown', sets: '4', reps: '12 reps', cat: 'strength', rest: '60', cals: '30' }, { name: 'Hammer Curls', sets: '3', reps: '10 reps', cat: 'strength', rest: '60', cals: '25' }],
        [],
    ],
    maintain: [
        [{ name: 'Jog / Run', sets: '1', reps: '20 min', cat: 'cardio', rest: '0', cals: '200' }, { name: 'Push-ups', sets: '3', reps: '15 reps', cat: 'strength', rest: '60', cals: '40' }],
        [{ name: 'Yoga', sets: '1', reps: '30 min', cat: 'flexibility', rest: '0', cals: '100' }],
        [{ name: 'Cycling', sets: '1', reps: '30 min', cat: 'cardio', rest: '0', cals: '250' }, { name: 'Core Circuit', sets: '3', reps: '15 reps', cat: 'core', rest: '45', cals: '50' }],
        [],
        [{ name: 'Swimming', sets: '1', reps: '30 min', cat: 'cardio', rest: '0', cals: '300' }],
        [{ name: 'Full Body HIIT', sets: '4', reps: '40s on/20s off', cat: 'hiit', rest: '120', cals: '350' }],
        [],
    ],
    endurance: [
        [{ name: 'Long Run', sets: '1', reps: '40 min', cat: 'cardio', rest: '0', cals: '400' }],
        [{ name: 'Cycling', sets: '1', reps: '45 min', cat: 'cardio', rest: '0', cals: '380' }, { name: 'Plank', sets: '3', reps: '60 sec', cat: 'core', rest: '30', cals: '25' }],
        [{ name: 'Yoga & Stretching', sets: '1', reps: '30 min', cat: 'flexibility', rest: '0', cals: '90' }],
        [{ name: 'Tempo Run', sets: '1', reps: '30 min', cat: 'cardio', rest: '0', cals: '350' }],
        [{ name: 'Swimming', sets: '1', reps: '45 min', cat: 'cardio', rest: '0', cals: '420' }],
        [{ name: 'Long Bike Ride', sets: '1', reps: '60 min', cat: 'cardio', rest: '0', cals: '500' }],
        [],
    ]
};

document.getElementById('autoGeneratePlan').addEventListener('click', () => {
    const goal = state.profile ? state.profile.goal : 'maintain';
    const plan = AUTO_PLANS[goal] || AUTO_PLANS.maintain;
    plan.forEach((dayExs, i) => {
        state.schedule[i] = dayExs.map(e => ({ ...e, done: false }));
    });
    save('schedule', state.schedule);
    renderDayTabs();
    renderExerciseList();
    toast('⚡', 'Plan Generated!', 'Your personalized weekly workout plan is ready!', 'success');
});

// ============ TIMER MODAL ============
let timerSec = 0, timerInterval = null, timerRunning = false;

function openTimer(name) {
    document.getElementById('timerExerciseName').textContent = name || 'Exercise';
    timerSec = 0; timerRunning = false;
    clearInterval(timerInterval);
    document.getElementById('timerDisplay').textContent = '00:00';
    document.getElementById('timerModal').classList.remove('hidden');
}

function formatTime(s) {
    const m = Math.floor(s / 60), sec = s % 60;
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

document.getElementById('timerStart').addEventListener('click', () => {
    if (timerRunning) return;
    timerRunning = true;
    timerInterval = setInterval(() => {
        timerSec++;
        document.getElementById('timerDisplay').textContent = formatTime(timerSec);
    }, 1000);
});
document.getElementById('timerPause').addEventListener('click', () => {
    timerRunning = false;
    clearInterval(timerInterval);
});
document.getElementById('timerReset').addEventListener('click', () => {
    timerRunning = false;
    clearInterval(timerInterval);
    timerSec = 0;
    document.getElementById('timerDisplay').textContent = '00:00';
});
document.getElementById('timerClose').addEventListener('click', () => {
    timerRunning = false;
    clearInterval(timerInterval);
    document.getElementById('timerModal').classList.add('hidden');
});

// ============ DAILY TASKS ============
const DEFAULT_TASKS = [
    { name: 'Drink 8 glasses of water 💧', cat: 'health', time: '08:00' }, { name: 'Morning workout 🏋️', cat: 'fitness', time: '07:00' },
    { name: 'Eat a healthy breakfast 🥗', cat: 'nutrition', time: '08:30' }, { name: 'Take a 10-minute walk 🚶', cat: 'fitness', time: '12:00' },
    { name: 'Meditation / mindfulness 🧘', cat: 'mental', time: '07:30' }, { name: 'Eat vegetables with lunch 🥦', cat: 'nutrition', time: '13:00' },
    { name: 'Evening stretch 🤸', cat: 'fitness', time: '18:00' }, { name: 'Read for 20 minutes 📚', cat: 'mental', time: '21:00' },
    { name: 'No screen 1 hr before bed 📵', cat: 'health', time: '22:00' }, { name: 'Sleep by 10:30 PM 😴', cat: 'health', time: '22:30' }
];

function renderTasks() {
    const list = document.getElementById('taskList');
    const filtered = state.taskFilter === 'all' ? state.tasks : state.tasks.filter(t => t.cat === state.taskFilter);
    const done = state.tasks.filter(t => t.done).length;
    const total = state.tasks.length;
    const pct = total ? Math.round(done / total * 100) : 0;
    document.getElementById('taskProgressText').textContent = `${done} / ${total} tasks`;
    document.getElementById('taskProgressFill').style.width = pct + '%';
    document.getElementById('progressEmoji').textContent =
        pct === 0 ? '🌱 Start your day!' : pct < 50 ? '⚡ Keep going!' : pct < 100 ? '🔥 Almost there!' : '🏆 All done! Amazing!';

    if (filtered.length === 0) {
        list.innerHTML = '<div style="text-align:center;color:var(--text2);padding:40px 0">No tasks yet. Add one above!</div>';
        return;
    }
    list.innerHTML = filtered.map((t, ri) => {
        const realIdx = state.tasks.indexOf(t);
        return `
      <div class="task-item ${t.done ? 'done' : ''}">
        <div class="task-check ${t.done ? 'checked' : ''}" data-idx="${realIdx}">✓</div>
        <div class="task-info">
          <div class="task-name">${t.name}</div>
          <div class="task-meta">
            <span class="task-cat-badge">${({ health: '🏥 Health', fitness: '🏃 Fitness', nutrition: '🥗 Nutrition', mental: '🧠 Mental', custom: '📝 Custom' })[t.cat] || t.cat}</span>
            ${t.time ? `<span class="task-time">🕐 ${t.time}</span>` : ''}
          </div>
        </div>
        <button class="task-delete" data-idx="${realIdx}">🗑</button>
      </div>`;
    }).join('');

    list.querySelectorAll('.task-check').forEach(el => el.addEventListener('click', () => toggleTask(+el.dataset.idx)));
    list.querySelectorAll('.task-delete').forEach(el => el.addEventListener('click', () => deleteTask(+el.dataset.idx)));
}

function toggleTask(i) {
    state.tasks[i].done = !state.tasks[i].done;
    save('tasks', state.tasks);
    renderTasks();
    if (state.tasks[i].done) toast('✅', 'Task done!', state.tasks[i].name, 'success');
}
function deleteTask(i) {
    state.tasks.splice(i, 1);
    save('tasks', state.tasks);
    renderTasks();
}

document.getElementById('addTaskBtn').addEventListener('click', () => {
    const name = document.getElementById('newTaskInput').value.trim();
    if (!name) { toast('⚠️', 'Empty task', 'Please enter a task name.', 'warning'); return; }
    state.tasks.push({ id: Date.now(), name, cat: document.getElementById('newTaskCategory').value, time: document.getElementById('newTaskTime').value, done: false });
    save('tasks', state.tasks);
    document.getElementById('newTaskInput').value = '';
    renderTasks();
    toast('✅', 'Task Added', name, 'success');
});
document.getElementById('newTaskInput').addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('addTaskBtn').click(); });

document.querySelectorAll('.task-tab').forEach(tab => {
    tab.addEventListener('click', () => {
        document.querySelectorAll('.task-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        state.taskFilter = tab.dataset.filter;
        renderTasks();
    });
});

document.getElementById('loadDefaultTasks').addEventListener('click', () => {
    DEFAULT_TASKS.forEach(t => {
        if (!state.tasks.find(e => e.name === t.name)) {
            state.tasks.push({ id: Date.now() + Math.random(), ...t, done: false });
        }
    });
    save('tasks', state.tasks);
    renderTasks();
    toast('📋', 'Schedule Loaded', 'Your healthy daily schedule is ready!', 'success');
});

// ============ REMINDERS ============
document.getElementById('enableNotifBtn').addEventListener('click', async () => {
    if (!('Notification' in window)) { toast('❌', 'Not Supported', 'Browser notifications not supported.', 'error'); return; }
    const perm = await Notification.requestPermission();
    state.notifPerm = perm === 'granted';
    updateNotifStatus();
    if (state.notifPerm) toast('🔔', 'Notifications On!', 'You will receive fitness reminders.', 'success');
    else toast('🔕', 'Blocked', 'Please allow notifications in browser settings.', 'warning');
});

function updateNotifStatus() {
    const on = state.notifPerm;
    const box = document.getElementById('notifStatus');
    box.classList.toggle('enabled', on);
    document.getElementById('notifIcon').textContent = on ? '🔔' : '🔕';
    document.getElementById('notifStatusText').textContent = on ? 'Notifications Enabled ✓' : 'Notifications Disabled';
    document.getElementById('notifStatusDesc').textContent = on ? 'You will receive reminders at scheduled times.' : 'Enable to receive fitness reminders.';
}

function renderReminders() {
    updateNotifStatus();
    const list = document.getElementById('reminderList');
    if (state.reminders.length === 0) {
        list.innerHTML = '<div style="text-align:center;color:var(--text2);padding:40px 0">No reminders yet. Create one above!</div>';
        return;
    }
    list.innerHTML = state.reminders.map((r, i) => `
    <div class="reminder-item" id="rem-${r.id}">
      <span class="rem-cat-icon">${REM_EMOJIS[r.cat] || '🔔'}</span>
      <div class="rem-info">
        <div class="rem-title">${r.title}</div>
        <div class="rem-meta">
          <span class="rem-time">🕐 ${r.time}</span>
          <span>${({ daily: 'Every day', weekdays: 'Weekdays', weekends: 'Weekends', once: 'Once' })[r.repeat] || r.repeat}</span>
          <span>${r.msg || ''}</span>
        </div>
      </div>
      <div class="rem-toggle ${r.on ? 'on' : ''}" data-idx="${i}" title="Toggle"></div>
      <button class="rem-delete" data-idx="${i}">🗑</button>
    </div>`).join('');

    list.querySelectorAll('.rem-toggle').forEach(el => el.addEventListener('click', () => toggleReminder(+el.dataset.idx)));
    list.querySelectorAll('.rem-delete').forEach(el => el.addEventListener('click', () => deleteReminder(+el.dataset.idx)));
}

function toggleReminder(i) { state.reminders[i].on = !state.reminders[i].on; save('reminders', state.reminders); renderReminders(); }
function deleteReminder(i) { state.reminders.splice(i, 1); save('reminders', state.reminders); renderReminders(); toast('🗑️', 'Deleted', 'Reminder removed.', 'info'); }

document.getElementById('addReminderBtn').addEventListener('click', () => {
    const title = document.getElementById('reminderTitle').value.trim();
    const time = document.getElementById('reminderTime').value;
    if (!title || !time) { toast('⚠️', 'Missing', 'Please enter a title and time.', 'warning'); return; }
    const rem = {
        id: Date.now(), title, time,
        cat: document.getElementById('reminderCategory').value,
        repeat: document.getElementById('reminderRepeat').value,
        msg: document.getElementById('reminderMessage').value.trim(),
        on: true
    };
    state.reminders.push(rem);
    save('reminders', state.reminders);
    ['reminderTitle', 'reminderMessage'].forEach(id => document.getElementById(id).value = '');
    renderReminders();
    toast('🔔', 'Reminder Set', `"${title}" at ${time}`, 'success');
});

// Check reminders every minute
function checkReminders() {
    const now = new Date();
    const hhmm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    const day = now.getDay(); // 0=Sun
    state.reminders.forEach(r => {
        if (!r.on || r.time !== hhmm) return;
        if (r.repeat === 'weekdays' && (day === 0 || day === 6)) return;
        if (r.repeat === 'weekends' && day > 0 && day < 6) return;
        // In-app toast
        toast(REM_EMOJIS[r.cat] || '🔔', r.title, r.msg || 'Time for your health habit!', 'info');
        // Browser notification
        if (state.notifPerm && Notification.permission === 'granted') {
            new Notification(r.title, { body: r.msg || 'FitCoach Pro Reminder', icon: '💪' });
        }
        if (r.repeat === 'once') { r.on = false; save('reminders', state.reminders); }
    });
}
setInterval(checkReminders, 60000);

// ============ AI TRAINER CHAT ============
const KB = {
    'beginner': "Great choice starting your fitness journey! 🌟 For beginners, I recommend:\n\n**Week 1-2:** 3 days/week of full body workouts\n• Push-ups: 3×8-10 reps\n• Squats: 3×10-12 reps\n• Plank: 3×20 sec\n• Jumping jacks: 3×30 sec\n\nRest 1 min between sets. Focus on form over speed. Increase reps weekly!",
    'calorie': "Calorie targets depend on your goal! 🍎\n\n**To lose weight:** BMR × 0.8 (eat less than you burn)\n**To maintain:** BMR × 1.0\n**To gain muscle:** BMR × 1.1–1.2\n\nA rough formula: **Body weight (lbs) × 15** = maintenance calories. Subtract 500 cal/day to lose ~0.5kg/week safely.",
    'water': "Hydration is KEY! 💧\n\n**General rule:** 8-10 glasses (2–2.5L) daily\n**Active people:** Add 500ml for every hour of exercise\n\n**Signs of dehydration:** Dark urine, fatigue, headaches, poor performance.\n\nPro tip: Drink a glass of water first thing every morning — it kick-starts your metabolism!",
    'workout time': "Any time you'll actually DO IT is the best time! ⏰\n\n**Morning:** Boosts metabolism, fewer distractions, better mood all day\n**Afternoon (3-5 PM):** Peak muscle strength, best coordination\n**Evening:** Stress relief, but may disrupt sleep if too late\n\nMy recommendation: Morning workouts win for consistency!",
    'muscle': "Building muscle takes patience and smart training! 💪\n\n**Key principles:**\n1. **Progressive overload** — increase weight/reps weekly\n2. **Protein** — 1.6–2.2g per kg body weight daily\n3. **Sleep** — muscles grow during sleep (7-9 hrs)\n4. **Compound lifts** — squats, deadlifts, bench press, rows\n5. **Consistency** — 3-5 sessions per week\n\nExpect 0.5–1kg of muscle per month with proper training.",
    'motivat': "LET'S GO! You've got this! 🔥🔥🔥\n\nRemember:\n• Every expert was once a beginner\n• Progress > Perfection\n• The workout you almost skipped is often the best one\n• You're not just changing your body — you're changing your LIFE\n\n**Today's challenge:** Do 10 push-ups right now. No excuses. GO! 💪",
    'pre-workout': "Pre-workout nutrition fuels your performance! 🥗\n\n**1-2 hours before:**\n• Oats + banana\n• Rice + chicken\n• Greek yogurt + fruit\n\n**30 min before:**\n• Banana (quick energy)\n• Sports drink\n• Small protein shake\n\n**Avoid:** Heavy fats, high fiber foods — they slow digestion and cause cramps!",
    'recovery': "Smart recovery = faster gains! 😴\n\n**Top recovery strategies:**\n1. **Sleep 7-9 hours** (most important!)\n2. **Protein within 30 min** post-workout\n3. **Foam rolling** — 5-10 min reduces soreness 30%\n4. **Cold/contrast showers** — reduces inflammation\n5. **Stay hydrated** — speeds nutrient delivery\n6. **Active recovery** — light walk or yoga on rest days\n\nMuscles grow during REST, not during workouts!",
    'lose': "Smart fat loss strategy! 🎯\n\n**The winning formula:**\n• Calorie deficit: 300-500 cal/day\n• High protein: 1.6g per kg (keeps muscle)\n• Cardio: 150-300 min/week\n• Strength train: Preserves muscle while losing fat\n• Sleep well: Poor sleep increases hunger hormones!\n\n**Realistic pace:** 0.5-1kg per week is healthy and sustainable.",
    'stretch': "Stretching is your body's maintenance routine! 🧘\n\n**Best practice:**\n• **Dynamic stretching** before workout (leg swings, arm circles)\n• **Static stretching** after workout (hold 30 sec each)\n\n**Key stretches daily:**\n• Hip flexors (for desk workers!)\n• Hamstrings\n• Chest opener\n• Shoulder rolls\n• Spine twist\n\nJust 10 min of daily stretching dramatically reduces injury risk!",
};

function getAIResponse(msg) {
    const lower = msg.toLowerCase();
    for (const [key, resp] of Object.entries(KB)) {
        if (lower.includes(key)) return resp;
    }
    // fallback contextual responses
    if (lower.includes('bmi') || lower.includes('weight') || lower.includes('fat')) return KB['lose'];
    if (lower.includes('diet') || lower.includes('nutrition') || lower.includes('eat')) return KB['pre-workout'];
    if (lower.includes('pain') || lower.includes('sore') || lower.includes('hurt')) return KB['recovery'];
    if (lower.includes('lazy') || lower.includes('tired') || lower.includes('quit')) return KB['motivat'];
    if (lower.includes('sleep')) return "😴 Sleep is foundational to fitness!\n\n**Target:** 7-9 hours every night\n**Tips:**\n• Same bedtime daily\n• Dark, cool room (18-20°C)\n• No screens 1 hr before bed\n• Avoid caffeine after 2 PM\n\nDuring sleep, your body releases growth hormone and repairs muscle tissue. Skimping on sleep LITERALLY slows your gains!";
    return "Great question! 💪 I'm focused on fitness expertise, so let me give you a general tip:\n\n**The 3 pillars of fitness are:**\n1. **Training** — progressive, consistent workouts\n2. **Nutrition** — fuel your body right\n3. **Recovery** — sleep and rest are not optional!\n\nFeel free to ask me about workouts, nutrition, motivation, or any specific fitness topic!";
}

function addChatMessage(role, text) {
    const messages = document.getElementById('chatMessages');
    const div = document.createElement('div');
    div.className = `chat-msg ${role}-msg`;
    div.innerHTML = `
    <div class="msg-avatar">${role === 'trainer' ? '🤖' : '🧑'}</div>
    <div class="msg-bubble">${text.replace(/\n/g, '<br>').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/•/g, '&bull;')}</div>`;
    messages.appendChild(div);
    messages.scrollTop = messages.scrollHeight;
}

function sendMessage(text) {
    if (!text.trim()) return;
    addChatMessage('user', text);
    state.chatCount++;
    document.getElementById('chatCount').textContent = state.chatCount;
    save('chatCount', state.chatCount);
    document.getElementById('chatInput').value = '';

    // Typing indicator
    const messages = document.getElementById('chatMessages');
    const typing = document.createElement('div');
    typing.className = 'chat-msg trainer-msg typing-indicator';
    typing.innerHTML = '<div class="msg-avatar">🤖</div><div class="msg-bubble">✍️ Coach is thinking...</div>';
    messages.appendChild(typing);
    messages.scrollTop = messages.scrollHeight;

    setTimeout(() => {
        typing.remove();
        const response = getAIResponse(text);
        addChatMessage('trainer', response);
        state.tipCount++;
        document.getElementById('tipCount').textContent = state.tipCount;
        save('tipCount', state.tipCount);
    }, 800 + Math.random() * 600);
}

document.getElementById('chatSendBtn').addEventListener('click', () => sendMessage(document.getElementById('chatInput').value));
document.getElementById('chatInput').addEventListener('keydown', e => { if (e.key === 'Enter') sendMessage(e.target.value); });
document.querySelectorAll('.quick-q-btn').forEach(btn => btn.addEventListener('click', () => sendMessage(btn.dataset.q)));

// ============ BOOT ============
function init() {
    loadAll();
    setupGreeting();

    if (state.profile) {
        applyProfile(state.profile);
        document.getElementById('setupCard').classList.add('hidden');
        document.getElementById('statsGrid').classList.remove('hidden');
        document.getElementById('dashboardGrid').classList.remove('hidden');
        renderDashboard();
    }

    // check notification permission
    if ('Notification' in window && Notification.permission === 'granted') {
        state.notifPerm = true;
    }

    // init exercise page data
    state.currentDay = (new Date().getDay() + 6) % 7;

    // restore chat counts
    document.getElementById('chatCount').textContent = state.chatCount;
    document.getElementById('tipCount').textContent = state.tipCount;
}

init();
