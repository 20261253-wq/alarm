// Web Alarm Hub Core Javascript Logic

// State Management
let alarms = [];
let activeAlarmInstance = null; // Currently firing alarm object
let audioCtx = null;
let synthInterval = null; // Audio synth loop interval
let notificationPermission = 'default';

// DOM Elements
const analogClock = document.getElementById('analogClock');
const hourHand = document.getElementById('hourHand');
const minuteHand = document.getElementById('minuteHand');
const secondHand = document.getElementById('secondHand');

const digitalTime = document.getElementById('digitalTime');
const digitalAmPm = document.getElementById('digitalAmPm');
const digitalDate = document.getElementById('digitalDate');

const themeToggleBtn = document.getElementById('themeToggleBtn');
const sunIcon = themeToggleBtn.querySelector('.sun-icon');
const moonIcon = themeToggleBtn.querySelector('.moon-icon');

// Form Spinner Elements
const alarmHour = document.getElementById('alarmHour');
const alarmMinute = document.getElementById('alarmMinute');
const hourUp = document.getElementById('hourUp');
const hourDown = document.getElementById('hourDown');
const minUp = document.getElementById('minUp');
const minDown = document.getElementById('minDown');

const alarmLabel = document.getElementById('alarmLabel');
const alarmSound = document.getElementById('alarmSound');
const dayChips = document.querySelectorAll('.day-chip');
const alarmForm = document.getElementById('alarmForm');
const permissionBanner = document.getElementById('permissionBanner');
const requestPermBtn = document.getElementById('requestPermBtn');
const alarmsList = document.getElementById('alarmsList');
const noAlarmsMsg = document.getElementById('noAlarmsMsg');

// Overlay Elements
const alarmFireOverlay = document.getElementById('alarmFireOverlay');
const fireTime = document.getElementById('fireTime');
const fireLabel = document.getElementById('fireLabel');
const fireMessage = document.getElementById('fireMessage');
const snoozeBtn = document.getElementById('snoozeBtn');
const dismissBtn = document.getElementById('dismissBtn');

// Active repeated days tracker for new alarm
let selectedDays = [];

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
  initClock();
  loadTheme();
  loadAlarms();
  setupEventListeners();
  updatePermissionBanner();
});

// Setup Listeners
function setupEventListeners() {
  // Theme Toggle
  themeToggleBtn.addEventListener('click', toggleTheme);

  // Spinners
  hourUp.addEventListener('click', () => adjustSpinner(alarmHour, 1, 0, 23));
  hourDown.addEventListener('click', () => adjustSpinner(alarmHour, -1, 0, 23));
  minUp.addEventListener('click', () => adjustSpinner(alarmMinute, 1, 0, 59));
  minDown.addEventListener('click', () => adjustSpinner(alarmMinute, -1, 0, 59));

  // Day Chip Toggles
  dayChips.forEach(chip => {
    chip.addEventListener('click', () => {
      const day = parseInt(chip.getAttribute('data-day'));
      chip.classList.toggle('active');
      if (chip.classList.contains('active')) {
        selectedDays.push(day);
      } else {
        selectedDays = selectedDays.filter(d => d !== day);
      }
    });
  });

  // Alarm Form Submit
  alarmForm.addEventListener('submit', handleAddAlarm);

  // Permission Request
  requestPermBtn.addEventListener('click', requestNotificationPermission);

  // Overlay Actions
  snoozeBtn.addEventListener('click', handleSnooze);
  dismissBtn.addEventListener('click', handleDismiss);

  // Windows window control buttons (decorative feedback)
  document.querySelectorAll('.window-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.classList.contains('close')) {
        alert('이 웹 알람은 탭을 열어둔 상태에서만 알람이 작동합니다! 브라우저 탭을 닫지 말아주세요.');
      } else {
        btn.style.transform = 'scale(0.85)';
        setTimeout(() => btn.style.transform = '', 150);
      }
    });
  });
}

// ----------------------------------------------------
// Theme Logic
// ----------------------------------------------------
function loadTheme() {
  const savedTheme = localStorage.getItem('theme') || 'dark';
  if (savedTheme === 'light') {
    document.body.classList.remove('dark-theme');
    document.body.classList.add('light-theme');
    sunIcon.style.display = 'none';
    moonIcon.style.display = 'block';
  } else {
    document.body.classList.remove('light-theme');
    document.body.classList.add('dark-theme');
    sunIcon.style.display = 'block';
    moonIcon.style.display = 'none';
  }
}

function toggleTheme() {
  if (document.body.classList.contains('dark-theme')) {
    document.body.classList.replace('dark-theme', 'light-theme');
    localStorage.setItem('theme', 'light');
    sunIcon.style.display = 'none';
    moonIcon.style.display = 'block';
  } else {
    document.body.classList.replace('light-theme', 'dark-theme');
    localStorage.setItem('theme', 'dark');
    sunIcon.style.display = 'block';
    moonIcon.style.display = 'none';
  }
}

// ----------------------------------------------------
// Spinner Controls
// ----------------------------------------------------
function adjustSpinner(inputElement, delta, min, max) {
  let val = parseInt(inputElement.value) + delta;
  if (val > max) val = min;
  if (val < min) val = max;
  inputElement.value = String(val).padStart(2, '0');
}

// ----------------------------------------------------
// Clock Engine
// ----------------------------------------------------
function initClock() {
  updateClock();
  // Sync to every 100ms to guarantee smooth second updates and precision ticking
  setInterval(updateClock, 100);
}

function updateClock() {
  const now = new Date();
  
  // 1. Digital Time Update
  let hours = now.getHours();
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  
  // Format to 12-hour for digital display
  const dispHours = String(hours % 12 || 12).padStart(2, '0');
  digitalTime.textContent = `${dispHours}:${minutes}:${seconds}`;
  digitalAmPm.textContent = ampm;

  // 2. Date Update
  const daysOfWeek = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
  const formattedDate = `${now.getFullYear()}년 ${now.getMonth() + 1}월 ${now.getDate()}일 ${daysOfWeek[now.getDay()]}`;
  digitalDate.textContent = formattedDate;

  // 3. Analog Clock Rotations
  const secDeg = now.getSeconds() * 6 + now.getMilliseconds() * 0.006; // smooth sweeping second hand
  const minDeg = now.getMinutes() * 6 + now.getSeconds() * 0.1;
  const hourDeg = (now.getHours() % 12) * 30 + now.getMinutes() * 0.5;

  hourHand.style.transform = `translateX(-50%) rotate(${hourDeg}deg)`;
  minuteHand.style.transform = `translateX(-50%) rotate(${minDeg}deg)`;
  secondHand.style.transform = `translateX(-50%) rotate(${secDeg}deg)`;

  // 4. Core Alarm Trigger Checker
  checkAlarms(now);
}

// ----------------------------------------------------
// Alarm Logic & Storage
// ----------------------------------------------------
function loadAlarms() {
  const saved = localStorage.getItem('alarms');
  alarms = saved ? JSON.parse(saved) : [];
  // Clear any old temporary snooze times on load
  alarms.forEach(a => delete a.snoozedUntil);
  renderAlarmsList();
}

function saveAlarms() {
  localStorage.setItem('alarms', JSON.stringify(alarms));
  renderAlarmsList();
}

function handleAddAlarm(e) {
  e.preventDefault();

  // Create AudioContext if user interacted to bypass browser policy
  initAudioContext();

  const hour = parseInt(alarmHour.value);
  const minute = parseInt(alarmMinute.value);
  const label = alarmLabel.value.trim() || '알람';
  const sound = alarmSound.value;

  const newAlarm = {
    id: Date.now(),
    hour,
    minute,
    label,
    sound,
    days: [...selectedDays], // duplicate array
    active: true
  };

  alarms.push(newAlarm);
  saveAlarms();

  // Reset form inputs (excluding spinners)
  alarmLabel.value = '';
  selectedDays = [];
  dayChips.forEach(chip => chip.classList.remove('active'));

  // Smooth scroll to list
  alarmsList.scrollTop = alarmsList.scrollHeight;
}

function deleteAlarm(id) {
  alarms = alarms.filter(a => a.id !== id);
  saveAlarms();
}

function toggleAlarmActive(id, active) {
  const alarm = alarms.find(a => a.id === id);
  if (alarm) {
    alarm.active = active;
    delete alarm.snoozedUntil; // Reset snooze status
    saveAlarms();
  }
}

function renderAlarmsList() {
  if (alarms.length === 0) {
    noAlarmsMsg.style.display = 'flex';
    // Remove existing item elements
    document.querySelectorAll('.alarm-item').forEach(el => el.remove());
    return;
  }
  noAlarmsMsg.style.display = 'none';

  // Read existing elements to update or redraw
  const currentItems = document.querySelectorAll('.alarm-item');
  currentItems.forEach(el => el.remove());

  alarms.sort((a, b) => (a.hour * 60 + a.minute) - (b.hour * 60 + b.minute));

  alarms.forEach(alarm => {
    const item = document.createElement('div');
    item.className = `alarm-item ${alarm.active ? '' : 'disabled'}`;
    item.id = `alarm-${alarm.id}`;

    // Time representation
    const ampm = alarm.hour >= 12 ? 'PM' : 'AM';
    const dispHour = String(alarm.hour % 12 || 12).padStart(2, '0');
    const dispMin = String(alarm.minute).padStart(2, '0');

    // Weekdays string
    const daysLabel = ['일', '월', '화', '수', '목', '금', '토'];
    let repeatText = '매일';
    if (alarm.days.length > 0 && alarm.days.length < 7) {
      repeatText = alarm.days.map(d => daysLabel[d]).join(', ') + ' 반복';
    } else if (alarm.days.length === 0) {
      repeatText = '한 번만 울림';
    }

    item.innerHTML = `
      <div class="alarm-info-left">
        <div class="alarm-time-display">
          <span class="alarm-time-digits">${dispHour}:${dispMin}</span>
          <span class="alarm-time-ampm">${ampm}</span>
        </div>
        <span class="alarm-label-display">${alarm.label}</span>
        <span class="alarm-days-display">${repeatText}</span>
      </div>
      <div class="alarm-actions-right">
        <label class="switch">
          <input type="checkbox" ${alarm.active ? 'checked' : ''} onchange="toggleAlarmActive(${alarm.id}, this.checked)">
          <span class="slider"></span>
        </label>
        <button class="delete-btn" onclick="deleteAlarm(${alarm.id})" aria-label="알람 삭제">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
          </svg>
        </button>
      </div>
    `;

    alarmsList.appendChild(item);
  });
}

// ----------------------------------------------------
// Alarm Triggering Logic
// ----------------------------------------------------
let lastCheckedMinute = -1;

function checkAlarms(now) {
  if (activeAlarmInstance) return; // If an alarm is already triggering, do not check others

  const currentMin = now.getMinutes();
  const currentSec = now.getSeconds();
  
  // Trigger check logic
  alarms.forEach(alarm => {
    if (!alarm.active) return;

    // Check Snooze first (precise timestamp check)
    if (alarm.snoozedUntil && Date.now() >= alarm.snoozedUntil) {
      fireAlarm(alarm);
      return;
    }

    // Standard clock check: runs once when the second hits 0
    if (currentSec === 0 && currentMin !== lastCheckedMinute) {
      const matchHour = now.getHours() === alarm.hour;
      const matchMin = currentMin === alarm.minute;

      if (matchHour && matchMin) {
        // If specific days are set, check if today is selected
        if (alarm.days.length > 0) {
          const currentDay = now.getDay();
          if (alarm.days.includes(currentDay)) {
            fireAlarm(alarm);
          }
        } else {
          // No days selected -> triggers once, then switches to inactive
          fireAlarm(alarm);
          // Turn off single-use alarm after triggering
          setTimeout(() => {
            alarm.active = false;
            saveAlarms();
          }, 2000);
        }
      }
    }
  });

  if (currentSec === 0) {
    lastCheckedMinute = currentMin;
  }
}

function fireAlarm(alarm) {
  activeAlarmInstance = alarm;

  // 1. Show Screen Overlay
  const ampm = alarm.hour >= 12 ? 'PM' : 'AM';
  const dispHour = String(alarm.hour % 12 || 12).padStart(2, '0');
  const dispMin = String(alarm.minute).padStart(2, '0');
  
  fireTime.textContent = `${dispHour}:${dispMin} ${ampm}`;
  fireLabel.textContent = alarm.label;
  
  const soundNames = {
    chime: '부드러운 차임벨',
    echo: '에코 사이렌',
    digital: '디지털 경보',
    peaceful: '평온한 숲'
  };
  fireMessage.textContent = `[${soundNames[alarm.sound] || '알람'}] 알람이 울리고 있습니다.`;

  alarmFireOverlay.style.display = 'flex';
  alarmFireOverlay.setAttribute('aria-hidden', 'false');

  // 2. Play Synthesized Sound
  startAlarmAudio(alarm.sound);

  // 3. Send Native Notification
  sendSystemNotification(alarm);
}

// Snooze: 5 minutes delay
function handleSnooze() {
  if (!activeAlarmInstance) return;

  stopAlarmAudio();
  alarmFireOverlay.style.display = 'none';
  alarmFireOverlay.setAttribute('aria-hidden', 'true');

  const snoozeDuration = 5 * 60 * 1000; // 5 minutes in ms
  activeAlarmInstance.snoozedUntil = Date.now() + snoozeDuration;
  
  // Show quick status toast or visual log
  console.log(`알람 스누즈 설정 완료: ${activeAlarmInstance.label}가 5분 후에 다시 울립니다.`);
  activeAlarmInstance = null;
}

// Dismiss alarm completely
function handleDismiss() {
  if (!activeAlarmInstance) return;

  stopAlarmAudio();
  alarmFireOverlay.style.display = 'none';
  alarmFireOverlay.setAttribute('aria-hidden', 'true');

  delete activeAlarmInstance.snoozedUntil;
  activeAlarmInstance = null;
}

// ----------------------------------------------------
// Web Audio API Sound Synthesizer Engine
// ----------------------------------------------------
function initAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function startAlarmAudio(type) {
  initAudioContext();
  if (synthInterval) clearInterval(synthInterval);

  let step = 0;
  
  // Define synthesizer loop based on sound selection
  if (type === 'chime') {
    // Elegant metal wind chime synthesizer
    const playChime = () => {
      if (!audioCtx) return;
      const now = audioCtx.currentTime;
      // Synthesize harmonic frequencies
      const freqs = [523.25, 659.25, 783.99, 987.77]; // C5, E5, G5, B5 (Major 7th chime)
      freqs.forEach((f, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);

        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.1);

        gain.gain.setValueAtTime(0.0, now + idx * 0.1);
        gain.gain.linearRampToValueAtTime(0.2, now + idx * 0.1 + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.1 + 1.8);

        osc.start(now + idx * 0.1);
        osc.stop(now + idx * 0.1 + 2.0);
      });
    };
    playChime();
    synthInterval = setInterval(playChime, 2500);

  } else if (type === 'echo') {
    // Dynamic sweeping Sci-Fi echo siren
    const playSiren = () => {
      if (!audioCtx) return;
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const delay = audioCtx.createDelay();
      const feedback = audioCtx.createGain();

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      
      // Setup simple feedback delay line (echo)
      gain.connect(delay);
      delay.connect(feedback);
      feedback.connect(delay);
      delay.connect(audioCtx.destination);

      delay.delayTime.setValueAtTime(0.25, now);
      feedback.gain.setValueAtTime(0.4, now);

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(400, now);
      // Sweep pitch up and down
      osc.frequency.exponentialRampToValueAtTime(900, now + 0.4);
      osc.frequency.exponentialRampToValueAtTime(400, now + 0.8);

      gain.gain.setValueAtTime(0.0, now);
      gain.gain.linearRampToValueAtTime(0.15, now + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);

      osc.start(now);
      osc.stop(now + 1.0);
    };
    playSiren();
    synthInterval = setInterval(playSiren, 1000);

  } else if (type === 'digital') {
    // Sharp high pitch digital alarm beep
    const playBeep = () => {
      if (!audioCtx) return;
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      osc.type = 'square';
      osc.frequency.setValueAtTime(2000, now);

      gain.gain.setValueAtTime(0.0, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.02);
      gain.gain.setValueAtTime(0.18, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

      osc.start(now);
      osc.stop(now + 0.15);
    };
    // Triple rapid beeps
    const tripleBeep = () => {
      playBeep();
      setTimeout(playBeep, 200);
      setTimeout(playBeep, 400);
    };
    tripleBeep();
    synthInterval = setInterval(tripleBeep, 1200);

  } else if (type === 'peaceful') {
    // Pentatonic calming forest harp synthesizer
    const playHarp = () => {
      if (!audioCtx) return;
      const now = audioCtx.currentTime;
      const pentatonic = [329.63, 392.00, 440.00, 523.25, 587.33, 659.25]; // E4, G4, A4, C5, D5, E5
      const noteCount = 5;
      
      for(let i = 0; i < noteCount; i++) {
        const randNote = pentatonic[Math.floor(Math.random() * pentatonic.length)];
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(randNote, now + i * 0.25);

        gain.gain.setValueAtTime(0.0, now + i * 0.25);
        gain.gain.linearRampToValueAtTime(0.12, now + i * 0.25 + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.25 + 1.2);

        osc.start(now + i * 0.25);
        osc.stop(now + i * 0.25 + 1.5);
      }
    };
    playHarp();
    synthInterval = setInterval(playHarp, 2800);
  }
}

function stopAlarmAudio() {
  if (synthInterval) {
    clearInterval(synthInterval);
    synthInterval = null;
  }
}

// ----------------------------------------------------
// System Notification Engine
// ----------------------------------------------------
function updatePermissionBanner() {
  if (!('Notification' in window)) {
    permissionBanner.style.display = 'none';
    return;
  }
  
  notificationPermission = Notification.permission;
  if (notificationPermission === 'granted') {
    permissionBanner.style.display = 'none';
  } else {
    permissionBanner.style.display = 'flex';
  }
}

function requestNotificationPermission() {
  if (!('Notification' in window)) return;
  
  Notification.requestPermission().then(permission => {
    notificationPermission = permission;
    updatePermissionBanner();
  });
}

function sendSystemNotification(alarm) {
  if (notificationPermission !== 'granted') return;

  const title = `Windows Alarm: ${alarm.label}`;
  const options = {
    body: `${alarm.hour.toString().padStart(2, '0')}:${alarm.minute.toString().padStart(2, '0')} - 일어날 시간입니다!`,
    icon: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="%230078d4" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    requireInteraction: true, // keeps notification active until user acts
    tag: `alarm-${alarm.id}`
  };

  const notification = new Notification(title, options);
  
  notification.onclick = function() {
    window.focus();
    // Dismiss/open app when clicked
    handleDismiss();
    notification.close();
  };
}
