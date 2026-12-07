
/* =====================================
   F-RUN RUNNING APP
   Complete app.js
===================================== */

const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);

const DB_KEY = 'frun.activities.v2';

let activities = JSON.parse(localStorage.getItem(DB_KEY) || '[]');

let mapRun = null;
let mapExplore = null;
let runLine = null;
let runMarker = null;

let watchId = null;
let timer = null;
let startedAt = 0;
let elapsedBeforePause = 0;

let paused = false;
let coords = [];
let lastPoint = null;
let distanceM = 0;
let pending = null;

/* =====================================
   NAVIGATION
===================================== */

function showPage(id) {
  $$('.page').forEach(p =>
    p.classList.toggle('active', p.id === id)
  );

  $$('.nav-item').forEach(b =>
    b.classList.toggle('active', b.dataset.go === id)
  );

  if (id === 'run') setTimeout(initRunMap, 150);
  if (id === 'routes') setTimeout(initExploreMap, 150);
  if (id === 'history') renderHistory();
  if (id === 'home') renderHome();
}

$$('[data-go]').forEach(b => {
  b.addEventListener('click', () => showPage(b.dataset.go));
});

if ($('#profileShortcut')) {
  $('#profileShortcut').onclick = () => showPage('profile');
}

/* =====================================
   MAP
===================================== */

function mapOptions(el, center = [-8.3667, 114.15]) {
  if (!window.L || !$('#' + el)) return null;

  const m = L.map(el, {
    zoomControl: false
  }).setView(center, 14);

  L.tileLayer(
    'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    {
      maxZoom: 19,
      attribution: '© OpenStreetMap'
    }
  ).addTo(m);

  L.control.zoom({
    position: 'bottomright'
  }).addTo(m);

  return m;
}

function initRunMap() {
  if (mapRun) {
    mapRun.invalidateSize();
    return;
  }

  mapRun = mapOptions('runMap');

  if (!mapRun) return;

  runLine = L.polyline([], {
    color: '#ff6500',
    weight: 5,
    opacity: 1
  }).addTo(mapRun);
}

function initExploreMap() {
  if (mapExplore) {
    mapExplore.invalidateSize();
    return;
  }

  mapExplore = mapOptions('exploreMap');
}

/* =====================================
   DISTANCE AND TIME
===================================== */

function haversine(a, b) {
  const R = 6371000;
  const rad = x => x * Math.PI / 180;

  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lng - a.lng);

  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) *
    Math.cos(rad(b.lat)) *
    Math.sin(dLon / 2) ** 2;

  return 2 * R * Math.asin(Math.sqrt(x));
}

function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec));

  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;

  return h
    ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getElapsed() {
  if (paused) return elapsedBeforePause;

  return elapsedBeforePause +
    (startedAt ? Math.floor((Date.now() - startedAt) / 1000) : 0);
}

function pace() {
  const km = distanceM / 1000;
  const mins = getElapsed() / 60;

  return km > 0 ? fmtTime(mins / km * 60) : '--:--';
}

function updateMetrics() {
  const km = distanceM / 1000;

  if ($('#runDistance')) {
    $('#runDistance').innerHTML =
      km.toFixed(2) + ' <i>km</i>';
  }

  if ($('#runDuration')) {
    $('#runDuration').textContent = fmtTime(getElapsed());
  }

  if ($('#runPace')) {
    $('#runPace').textContent = pace();
  }
}

/* =====================================
   GPS TRACKING
===================================== */

function gpsError(err) {
  const messages = {
    1: 'Izin lokasi ditolak. Aktifkan izin lokasi aplikasi.',
    2: 'GPS belum mendapatkan lokasi.',
    3: 'GPS terlalu lama merespons. Coba lagi.'
  };

  if ($('#gpsStatus')) {
    $('#gpsStatus').textContent =
      messages[err.code] || 'GPS tidak tersedia.';
  }
}

function startTracking() {
  if (!navigator.geolocation) {
    alert('Perangkat tidak mendukung GPS.');
    return;
  }

  if (watchId !== null) return;

  paused = false;
  startedAt = Date.now();

  clearInterval(timer);
  timer = setInterval(updateMetrics, 1000);

  watchId = navigator.geolocation.watchPosition(
    pos => {
      const p = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        alt: pos.coords.altitude,
        ts: pos.timestamp || Date.now(),
        accuracy: pos.coords.accuracy
      };

      if (p.accuracy > 50) {
        if ($('#gpsStatus')) {
          $('#gpsStatus').textContent =
            'Mencari GPS lebih akurat...';
        }
        return;
      }

      if (lastPoint) {
        const d = haversine(lastPoint, p);

        // Mengurangi kesalahan pembacaan GPS
        if (d >= 2 && d < 100) {
          distanceM += d;
        }
      }

      lastPoint = p;
      coords.push(p);

      initRunMap();

      if (mapRun && runLine) {
        runLine.addLatLng([p.lat, p.lng]);

        if (!runMarker) {
          runMarker = L.circleMarker(
            [p.lat, p.lng],
            {
              radius: 7,
              color: '#ffffff',
              weight: 3,
              fillColor: '#ff6500',
              fillOpacity: 1
            }
          ).addTo(mapRun);
        } else {
          runMarker.setLatLng([p.lat, p.lng]);
        }

        mapRun.setView([p.lat, p.lng], 17);
      }

      if ($('#gpsStatus')) {
        $('#gpsStatus').textContent =
          `● GPS aktif · akurasi ±${Math.round(p.accuracy)} m`;
      }

      updateMetrics();
    },
    gpsError,
    {
      enableHighAccuracy: true,
      maximumAge: 1000,
      timeout: 20000
    }
  );

  if ($('#startRun')) $('#startRun').disabled = true;
  if ($('#pauseRun')) $('#pauseRun').disabled = false;
  if ($('#finishRun')) $('#finishRun').disabled = false;
  if ($('#pauseRun')) $('#pauseRun').textContent = 'Jeda';
}

/* =====================================
   START / PAUSE / RESUME
===================================== */

function pauseTracking() {
  if (watchId !== null) {
    navigator.geolocation.clearWatch(watchId);
  }

  watchId = null;
  clearInterval(timer);

  elapsedBeforePause = getElapsed();
  startedAt = 0;
  paused = true;

  if ($('#pauseRun')) $('#pauseRun').textContent = 'Lanjut';
  if ($('#gpsStatus')) $('#gpsStatus').textContent = '● Lari dijeda';
}

function resumeTracking() {
  if (!paused) return;

  paused = false;
  startTracking();
}

if ($('#startRun')) {
  $('#startRun').onclick = () => {
    if (coords.length === 0) {
      distanceM = 0;
      elapsedBeforePause = 0;
      startedAt = 0;
      lastPoint = null;
      coords = [];
      paused = false;

      if (runLine) runLine.setLatLngs([]);

      if (runMarker && mapRun) {
        mapRun.removeLayer(runMarker);
      }

      runMarker = null;
    }

    startTracking();
  };
}

if ($('#pauseRun')) {
  $('#pauseRun').onclick = () => {
    if (watchId !== null) {
      pauseTracking();
    } else {
      resumeTracking();
    }
  };
}

/* =====================================
   FINISH RUN
===================================== */

if ($('#finishRun')) {
  $('#finishRun').onclick = () => {
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
    }

    watchId = null;
    clearInterval(timer);

    elapsedBeforePause = getElapsed();
    startedAt = 0;
    paused = true;

    const sec = elapsedBeforePause;
    const km = distanceM / 1000;

    pending = {
      id: Date.now(),
      date: new Date().toISOString(),
      distance: km,
      duration: sec,
      pace: km > 0 ? sec / 60 / km : null,
      coords: coords.slice()
    };

    if ($('#saveDistance')) {
      $('#saveDistance').textContent = km.toFixed(2) + ' km';
    }

    if ($('#saveDuration')) {
      $('#saveDuration').textContent = fmtTime(sec);
    }

    if ($('#savePace')) {
      $('#savePace').textContent =
        pending.pace ? fmtTime(pending.pace) : '--:--';
    }

    if ($('#saveModal')) {
      $('#saveModal').classList.remove('hidden');
    }

    if ($('#startRun')) $('#startRun').disabled = true;
    if ($('#pauseRun')) $('#pauseRun').disabled = true;
    if ($('#finishRun')) $('#finishRun').disabled = true;

    if ($('#gpsStatus')) {
      $('#gpsStatus').textContent = '● Aktivitas selesai';
    }
  };
}

/* =====================================
   SAVE ACTIVITY
===================================== */

function saveActivity() {
  if (pending && pending.distance >= 0) {
    activities.unshift(pending);

    localStorage.setItem(
      DB_KEY,
      JSON.stringify(activities)
    );
  }

  pending = null;

  if ($('#saveModal')) {
    $('#saveModal').classList.add('hidden');
  }

  resetRun();
  showPage('history');
}

if ($('#saveActivity')) {
  $('#saveActivity').onclick = saveActivity;
}

if ($('#discardActivity')) {
  $('#discardActivity').onclick = () => {
    pending = null;

    if ($('#saveModal')) {
      $('#saveModal').classList.add('hidden');
    }

    resetRun();
  };
}

function resetRun() {
  distanceM = 0;
  elapsedBeforePause = 0;
  startedAt = 0;
  coords = [];
  lastPoint = null;
  paused = false;

  clearInterval(timer);

  if (runLine) runLine.setLatLngs([]);

  if (runMarker && mapRun) {
    mapRun.removeLayer(runMarker);
  }

  runMarker = null;

  if ($('#startRun')) $('#startRun').disabled = false;
  if ($('#pauseRun')) $('#pauseRun').disabled = true;
  if ($('#finishRun')) $('#finishRun').disabled = true;
  if ($('#pauseRun')) $('#pauseRun').textContent = 'Jeda';
  if ($('#gpsStatus')) $('#gpsStatus').textContent = 'GPS siap';

  updateMetrics();
}

/* =====================================
   TRANSPARENT ROUTE PNG EXPORT
===================================== */

function downloadRoute(activity) {
  if (!activity || !activity.coords || activity.coords.length < 2) {
    alert('Rute GPS belum cukup untuk dibuat menjadi gambar.');
    return;
  }

  const canvas = document.createElement('canvas');

  canvas.width = 900;
  canvas.height = 1600;

  const ctx = canvas.getContext('2d');

  // Canvas sengaja tidak diberi background.
  // Hasil PNG akan transparan.

  const points = activity.coords;

  const lats = points.map(p => p.lat);
  const lngs = points.map(p => p.lng);

  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);

  const latCenter = (minLat + maxLat) / 2;
  const latScale = Math.cos(latCenter * Math.PI / 180);

  const mapPoints = points.map(p => ({
    x: (p.lng - minLng) * latScale,
    y: maxLat - p.lat
  }));

  const minX = Math.min(...mapPoints.map(p => p.x));
  const maxX = Math.max(...mapPoints.map(p => p.x));
  const minY = Math.min(...mapPoints.map(p => p.y));
  const maxY = Math.max(...mapPoints.map(p => p.y));

  const routeWidth = 500;
  const routeHeight = 500;

  const scale = Math.min(
    routeWidth / Math.max(maxX - minX, 0.000001),
    routeHeight / Math.max(maxY - minY, 0.000001)
  );

  const offsetX = 450 - ((maxX + minX) / 2) * scale;
  const offsetY = 1050 - ((maxY + minY) / 2) * scale;

  const xy = mapPoints.map(p => ({
    x: p.x * scale + offsetX,
    y: p.y * scale + offsetY
  }));

  // METRICS

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';

  ctx.font = 'bold 48px Arial';
  ctx.fillText('Jarak', 450, 110);

  ctx.font = 'bold 108px Arial';
  ctx.fillText(
    activity.distance.toFixed(2).replace('.', ',') + ' km',
    450,
    215
  );

  ctx.font = 'bold 48px Arial';
  ctx.fillText('Pace', 450, 340);

  ctx.font = 'bold 108px Arial';
  ctx.fillText(
    activity.pace ? fmtTime(activity.pace) + ' /km' : '--:-- /km',
    450,
    445
  );

  ctx.font = 'bold 48px Arial';
  ctx.fillText('Waktu', 450, 570);

  ctx.font = 'bold 108px Arial';
  ctx.fillText(fmtTime(activity.duration), 450, 675);

  // ROUTE LINE

  ctx.save();

  ctx.beginPath();
  ctx.moveTo(xy[0].x, xy[0].y);

  for (let i = 1; i < xy.length; i++) {
    ctx.lineTo(xy[i].x, xy[i].y);
  }

  ctx.strokeStyle = '#ff6500';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  // START POINT

  ctx.beginPath();
  ctx.arc(xy[0].x, xy[0].y, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#ff6500';
  ctx.fill();

  // FINISH POINT

  ctx.beginPath();
  ctx.arc(
    xy[xy.length - 1].x,
    xy[xy.length - 1].y,
    10,
    0,
    Math.PI * 2
  );
  ctx.fill();

  ctx.restore();

  // F-RUN BRANDING

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 65px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('F-RUN', 450, 1460);

  // DOWNLOAD PNG

  const link = document.createElement('a');

  link.download =
    'F-RUN-' + new Date(activity.date).getTime() + '.png';

  link.href = canvas.toDataURL('image/png');
  link.click();
}

/* =====================================
   ADD DOWNLOAD BUTTON TO SAVE MODAL
===================================== */

function setupDownloadButton() {
  const modal = $('#saveModal');

  if (!modal || $('#downloadPendingRoute')) return;

  const btn = document.createElement('button');

  btn.id = 'downloadPendingRoute';
  btn.type = 'button';
  btn.textContent = '↓ Download Rute PNG';

  btn.style.cssText =
    'width:100%;padding:14px;margin-top:10px;' +
    'border:1px solid #ff6500;border-radius:12px;' +
    'background:transparent;color:#ff6500;' +
    'font-weight:bold;font-size:15px;';

  const saveBtn = $('#saveActivity');

  if (saveBtn) {
    saveBtn.parentNode.insertBefore(btn, saveBtn);
  } else {
    modal.appendChild(btn);
  }

  btn.onclick = () => {
    if (pending) downloadRoute(pending);
  };
}

setupDownloadButton();

/* =====================================
   HISTORY
===================================== */

function renderHistory() {
  const el = $('#historyList');

  if (!el) return;

  if (!activities.length) {
    el.innerHTML =
      '<div class="empty">Belum ada riwayat lari.</div>';
    return;
  }

  el.innerHTML = activities.map(a => `
    <article class="run-row">
      <div class="route-thumb">⌁</div>

      <div class="run-info">
        <b>${new Date(a.date).toLocaleDateString('id-ID', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric'
        })}</b>

        <small>
          ${fmtTime(a.duration)} · Pace
          ${a.pace ? fmtTime(a.pace) : '--:--'}/km
        </small>

        <button
          class="download-history"
          data-id="${a.id}"
          style="
            margin-top:8px;
            padding:7px 12px;
            border-radius:8px;
            border:1px solid #ff6500;
            color:#ff6500;
            background:transparent;
          "
        >
          ↓ Download Rute
        </button>
      </div>

      <div class="run-distance">
        ${Number(a.distance).toFixed(2)}
        <small style="display:block">km</small>
      </div>
    </article>
  `).join('');

  $$('.download-history').forEach(btn => {
    btn.onclick = () => {
      const activity = activities.find(
        a => String(a.id) === btn.dataset.id
      );

      downloadRoute(activity);
    };
  });
}

/* =====================================
   HOME DASHBOARD
===================================== */

function renderHome() {
  const km = activities.reduce((s, a) => s + a.distance, 0);
  const sec = activities.reduce((s, a) => s + a.duration, 0);
  const paceVal = km ? sec / 60 / km : null;

  if ($('#totalDistance')) {
    $('#totalDistance').textContent = km.toFixed(2);
  }

  if ($('#totalRuns')) {
    $('#totalRuns').textContent = activities.length;
  }

  if ($('#totalTime')) {
    $('#totalTime').textContent = Math.round(sec / 60) + ' mnt';
  }

  if ($('#avgPace')) {
    $('#avgPace').textContent =
      paceVal ? fmtTime(paceVal) : '--:--';
  }

  if ($('#rankDistance')) {
    $('#rankDistance').textContent = km.toFixed(2);
  }

  if ($('#profileRuns')) {
    $('#profileRuns').textContent = activities.length;
  }

  if ($('#recentRuns')) {
    $('#recentRuns').innerHTML = activities.length
      ? activities.slice(0, 3).map(a => `
        <article class="run-row">
          <div class="route-thumb">⌁</div>
          <div class="run-info">
            <b>${new Date(a.date).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short'
            })}</b>
            <small>
              ${fmtTime(a.duration)} ·
              ${a.pace ? fmtTime(a.pace) : '--:--'}/km
            </small>
          </div>
          <div class="run-distance">
            ${a.distance.toFixed(2)} km
          </div>
        </article>
      `).join('')
      : '<div class="empty">Belum ada aktivitas. Yuk mulai lari!</div>';
  }
}

/* =====================================
   EXPLORE LOCATION
===================================== */

if ($('#locateExplore')) {
  $('#locateExplore').onclick = () => {
    if (!navigator.geolocation) {
      alert('GPS tidak didukung.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      p => {
        const ll = [
          p.coords.latitude,
          p.coords.longitude
        ];

        initExploreMap();

        if (!mapExplore) return;

        mapExplore.setView(ll, 16);

        L.marker(ll)
          .addTo(mapExplore)
          .bindPopup('Lokasi kamu')
          .openPopup();
      },
      e => alert('Lokasi belum bisa diakses: ' + e.message),
      { enableHighAccuracy: true }
    );
  };
}

if ($('#enableNearby')) {
  $('#enableNearby').onclick = () => {
    alert('Fitur lokasi sekitar akan tersedia setelah konfigurasi server.');
  };
}

/* =====================================
   SERVICE WORKER
===================================== */

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('sw.js')
      .catch(err => console.log('SW:', err));
  });
}

/* =====================================
   INITIALIZE APP
===================================== */

renderHome();
updateMetrics();

console.log('F-RUN initialized successfully');

