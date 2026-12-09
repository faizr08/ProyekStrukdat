import { formatDistance, formatDuration } from './routing.js';

const escapeHtml = (value = '') =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');

export const shortName = (value = '', max = 46) => {
  const text = String(value).split(',')[0].trim() || String(value);
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
};

export class UI {
  constructor(handlers = {}) {
    this.handlers = handlers;
    this.searchCache = [];
    this.toastTimer = null;

    this.els = {
      panel: document.getElementById('panel'),
      collapse: document.getElementById('btn-collapse'),
      reopen: document.getElementById('btn-reopen'),
      searchForm: document.getElementById('search-form'),
      searchInput: document.getElementById('search-input'),
      searchResults: document.getElementById('search-results'),
      addStart: document.getElementById('btn-add-start'),
      addDest: document.getElementById('btn-add-dest'),
      addHint: document.getElementById('add-hint'),
      pointsCount: document.getElementById('points-count'),
      pointsList: document.getElementById('points-list'),
      reset: document.getElementById('btn-reset'),
      route: document.getElementById('btn-route'),
      toast: document.getElementById('toast'),
      analysisToggle: document.getElementById('btn-analysis'),
      analysis: document.getElementById('analysis'),
      bfsOrder: document.getElementById('bfs-order'),
      dfsOrder: document.getElementById('dfs-order'),
      dijkstraOut: document.getElementById('dijkstra-out'),
      toggleGraph: document.getElementById('toggle-graph'),
      toggleMajorRoads: document.getElementById('toggle-major-roads'),
      toggleLandmarks: document.getElementById('toggle-landmarks'),
      meetingMode: document.getElementById('btn-meeting-mode'),
      meetingClear: document.getElementById('btn-meeting-clear'),
      meetingFind: document.getElementById('btn-meeting-find'),
      meetingHint: document.getElementById('meeting-hint'),
      meetingHomes: document.getElementById('meeting-homes'),
      meetingResult: document.getElementById('meeting-result'),
      meetingSummary: document.getElementById('meeting-summary'),
      meetingDistances: document.getElementById('meeting-distances'),
      routeBadge: document.getElementById('route-badge'),
      routeEmpty: document.getElementById('route-empty'),
      routeResult: document.getElementById('route-result'),
      routeSummary: document.getElementById('route-summary'),
      routeDistance: document.getElementById('route-distance'),
      routeDuration: document.getElementById('route-duration'),
      routeStops: document.getElementById('route-stops'),
      routeLegs: document.getElementById('route-legs'),
      greedyRow: document.getElementById('greedy-row'),
      greedyDistance: document.getElementById('greedy-distance'),
      greedyMeta: document.getElementById('greedy-meta'),
      greedy: document.getElementById('btn-greedy'),
      animate: document.getElementById('btn-animate'),
    };

    this._bind();
  }

  _bind() {
    this.els.collapse?.addEventListener('click', () => {
      this.els.panel.classList.add('is-collapsed');
    });
    this.els.reopen?.addEventListener('click', () => {
      this.els.panel.classList.remove('is-collapsed');
    });

    this.els.addStart?.addEventListener('click', () => this.handlers.onAddKind?.('start'));
    this.els.addDest?.addEventListener('click', () => this.handlers.onAddKind?.('dest'));

    this.els.reset?.addEventListener('click', () => this.handlers.onReset?.());
    this.els.route?.addEventListener('click', () => this.handlers.onRoute?.());

    this.els.pointsList?.addEventListener('click', (event) => {
      const button = event.target.closest('[data-action]');
      if (!button) return;
      const { action, id } = button.dataset;
      if (action === 'remove') this.handlers.onRemovePoint?.(id);
      if (action === 'up') this.handlers.onMovePoint?.(id, -1);
      if (action === 'down') this.handlers.onMovePoint?.(id, 1);
    });

    this.els.searchForm?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const query = this.els.searchInput.value.trim();
      if (!query) return;
      this.setSearchBusy(true);
      try {
        const results = (await this.handlers.onSearch?.(query)) || [];
        this.renderSearchResults(results);
      } catch (error) {
        console.error(error);
        this.showToast('Pencarian gagal. Coba lagi.', 'error');
      } finally {
        this.setSearchBusy(false);
      }
    });

    this.els.searchResults?.addEventListener('click', (event) => {
      const button = event.target.closest('[data-index]');
      if (!button) return;
      const result = this.searchCache[Number(button.dataset.index)];
      if (result) this.handlers.onPickSearch?.(result);
      this.hideSearchResults();
    });

    this.els.analysisToggle?.addEventListener('click', () => {
      const open = this.els.analysis.hidden;
      this.els.analysis.hidden = !open;
      this.els.analysisToggle.setAttribute('aria-expanded', String(open));
      this.els.analysisToggle.classList.toggle('is-open', open);
    });

    this.els.toggleGraph?.addEventListener('change', () => {
      this.handlers.onToggleGraph?.(this.els.toggleGraph.checked);
    });

    this.els.toggleMajorRoads?.addEventListener('change', () => {
      this.handlers.onToggleMajorRoads?.(this.els.toggleMajorRoads.checked);
    });

    this.els.toggleLandmarks?.addEventListener('change', () => {
      this.handlers.onToggleLandmarks?.(this.els.toggleLandmarks.checked);
    });

    this.els.meetingMode?.addEventListener('click', () => this.handlers.onMeetingMode?.());
    this.els.meetingClear?.addEventListener('click', () => this.handlers.onClearMeeting?.());
    this.els.meetingFind?.addEventListener('click', () => this.handlers.onFindMeeting?.());
    this.els.meetingHomes?.addEventListener('click', (event) => {
      const button = event.target.closest('[data-action="remove-meeting"]');
      if (button) this.handlers.onRemoveMeetingHome?.(button.dataset.id);
    });

    this.els.greedy?.addEventListener('click', () => this.handlers.onGreedy?.());

    this.els.animate?.addEventListener('click', () => this.handlers.onAnimate?.());
  }

  setAddKind(kind) {
    this.els.addStart?.classList.toggle('is-active', kind === 'start');
    this.els.addDest?.classList.toggle('is-active', kind === 'dest');
    if (this.els.addHint) {
      this.els.addHint.textContent =
        kind === 'start'
          ? 'Klik peta untuk menaruh / mengganti titik awal.'
          : 'Klik peta untuk menambah titik tujuan. Bisa berkali-kali.';
    }
  }

  setSearchBusy(busy) {
    const button = this.els.searchForm?.querySelector('button');
    if (button) {
      button.disabled = busy;
      button.textContent = busy ? '…' : 'Cari';
    }
  }

  setGreedyBusy(busy) {
    if (!this.els.greedy) return;
    this.els.greedy.disabled = busy;
    this.els.greedy.textContent = busy ? 'Membandingkan…' : 'Bandingkan';
  }

  setRouteBusy(busy) {
    if (!this.els.route) return;
    this.els.route.disabled = busy;
    this.els.route.textContent = busy ? 'Menjalankan…' : 'Jalankan';
  }

  setAnimating(active) {
    if (!this.els.animate) return;
    this.els.animate.textContent = active ? '⏹ Stop Putar' : '▶ Putar Rute';
    this.els.animate.classList.toggle('is-active', active);
  }

  setMeetingMode(active, count) {
    if (this.els.meetingMode) {
      this.els.meetingMode.classList.toggle('is-active', active);
      this.els.meetingMode.setAttribute('aria-pressed', String(active));
      this.els.meetingMode.textContent = active
        ? `Klik peta · Rumah ${String.fromCharCode(65 + count)} (${count}/3)`
        : '＋ Tandai rumah';
    }

    if (this.els.meetingHint) {
      this.els.meetingHint.textContent = active
        ? `Pilih lokasi rumah ${String.fromCharCode(65 + count)} di peta, atau cari alamat lalu pilih hasilnya.`
        : count === 3
          ? 'Tiga rumah siap. Hitung kandidat dengan jarak jalan terjauh yang paling pendek.'
          : `Pilih ${3 - count} rumah lagi. Gunakan peta atau pencarian lokasi.`;
    }
  }

  setMeetingBusy(busy, count) {
    if (this.els.meetingFind) {
      this.els.meetingFind.disabled = busy || count !== 3;
      this.els.meetingFind.textContent = busy ? 'Menghitung…' : 'Hitung titik temu';
    }
    if (this.els.meetingClear) this.els.meetingClear.disabled = busy;
    if (this.els.meetingMode) this.els.meetingMode.disabled = busy || count >= 3;
  }

  renderMeetingHomes(homes, active = false) {
    if (this.els.meetingHomes) {
      this.els.meetingHomes.innerHTML = homes.length
        ? homes
            .map(
              (home, index) => `<li class="meeting-home">
                <span class="meeting-home__badge">${String.fromCharCode(65 + index)}</span>
                <span class="meeting-home__name" title="${escapeHtml(home.name)}">${escapeHtml(
                  shortName(home.name, 34),
                )}</span>
                <button class="mini mini--danger" data-action="remove-meeting" data-id="${escapeHtml(
                  home.id,
                )}" title="Hapus rumah ${String.fromCharCode(65 + index)}">✕</button>
              </li>`,
            )
            .join('')
        : '<li class="empty">Tandai tiga rumah untuk membandingkan jarak.</li>';
    }
    this.setMeetingMode(active, homes.length);
    this.setMeetingBusy(false, homes.length);
  }

  renderMeetingResult(result, homes) {
    if (this.els.meetingSummary) {
      this.els.meetingSummary.textContent =
        `Dari kandidat peta yang diuji, titik ini memiliki jarak jalan terjauh paling pendek (${formatDistance(result.maxDistance)}). Rentang jarak: ${formatDistance(result.spread)}.`;
    }
    if (this.els.meetingDistances) {
      this.els.meetingDistances.innerHTML = result.distances
        .map(
          (distance, index) => `<li>
            <span>Rumah ${String.fromCharCode(65 + index)} · ${escapeHtml(
              shortName(homes[index].name, 24),
            )}</span>
            <b>${escapeHtml(formatDistance(distance))}</b>
          </li>`,
        )
        .join('');
    }
    if (this.els.meetingResult) this.els.meetingResult.hidden = false;
  }

  clearMeetingResult() {
    if (this.els.meetingResult) this.els.meetingResult.hidden = true;
    if (this.els.meetingSummary) this.els.meetingSummary.textContent = '';
    if (this.els.meetingDistances) this.els.meetingDistances.innerHTML = '';
  }

  renderRoute({ distance, duration, legs = [], labels = [], stopCount = 0 } = {}) {
    if (this.els.routeDistance) this.els.routeDistance.textContent = formatDistance(distance);
    if (this.els.routeDuration) this.els.routeDuration.textContent = formatDuration(duration);
    if (this.els.routeStops) {
      this.els.routeStops.textContent = `${stopCount} titik`;
    }
    if (this.els.routeSummary) {
      this.els.routeSummary.textContent =
        `Rute Anda sepanjang ${formatDistance(distance)}. Yakin itu yang terpendek? Tekan Bandingkan.`;
    }
    this.setAnimating(false);
    if (this.els.animate) this.els.animate.hidden = false;

    const rows = legs.map((leg, index) => {
      const from = shortName(labels[index] ?? String(index), 28);
      const to = shortName(labels[index + 1] ?? String(index + 1), 28);
      return `<li class="route-leg">
        <span class="route-leg__path">${escapeHtml(from)} → ${escapeHtml(to)}</span>
        <span class="route-leg__meta">${escapeHtml(formatDistance(leg.distance))} · ${escapeHtml(
          formatDuration(leg.duration),
        )}</span>
      </li>`;
    });

    if (this.els.routeLegs) this.els.routeLegs.innerHTML = rows.join('');
    if (this.els.routeBadge) {
      this.els.routeBadge.textContent = `${legs.length} ruas`;
      this.els.routeBadge.hidden = false;
    }
    if (this.els.routeEmpty) this.els.routeEmpty.hidden = true;
    if (this.els.routeResult) this.els.routeResult.hidden = false;
  }

  clearRoute() {
    if (this.els.routeResult) this.els.routeResult.hidden = true;
    if (this.els.routeEmpty) this.els.routeEmpty.hidden = false;
    if (this.els.routeLegs) this.els.routeLegs.innerHTML = '';
    if (this.els.routeDistance) this.els.routeDistance.textContent = '—';
    if (this.els.routeDuration) this.els.routeDuration.textContent = '—';
    if (this.els.routeStops) this.els.routeStops.textContent = '—';
    if (this.els.routeSummary) this.els.routeSummary.textContent = '';
    if (this.els.routeBadge) this.els.routeBadge.hidden = true;
    this.clearGreedyCompare();
    if (this.els.animate) {
      this.setAnimating(false);
      this.els.animate.hidden = true;
    }
  }

  clearGreedyCompare() {
    if (this.els.greedyDistance) this.els.greedyDistance.textContent = '—';
    if (this.els.greedyMeta) {
      this.els.greedyMeta.textContent = 'dari tiap posisi, pilih tujuan terdekat berikutnya';
    }
    this.els.greedyRow?.classList.remove('is-active');
  }

  renderSearchResults(results) {
    this.searchCache = results;
    if (!this.els.searchResults) return;
    if (!results.length) {
      this.els.searchResults.innerHTML = '<p class="hint">Lokasi tidak ditemukan.</p>';
    } else {
      this.els.searchResults.innerHTML = results
        .map(
          (item, index) => `
          <button class="search-item" type="button" data-index="${index}">
            <strong>${escapeHtml(shortName(item.name))}</strong>
            <span>${escapeHtml(item.name)}</span>
          </button>`,
        )
        .join('');
    }
    this.els.searchResults.hidden = false;
  }

  hideSearchResults() {
    if (this.els.searchResults) {
      this.els.searchResults.hidden = true;
      this.els.searchResults.innerHTML = '';
    }
  }

  renderAnalysis(analysis) {
    const { bfs = [], dfs = [], dijkstra = [], hasStart = false } = analysis || {};
    const empty = '<span class="muted">Tambahkan titik awal terlebih dahulu.</span>';
    const emptyDest = '<span class="muted">Belum ada titik tujuan.</span>';
    const orderText = (items) => (items.length ? escapeHtml(items.join(' → ')) : empty);

    if (this.els.bfsOrder) {
      this.els.bfsOrder.innerHTML = orderText(bfs);
    }
    if (this.els.dfsOrder) {
      this.els.dfsOrder.innerHTML = orderText(dfs);
    }
    if (this.els.dijkstraOut) {
      const rows = dijkstra.map(
        (item) =>
          `<li><span>${escapeHtml(item.label)}</span><b>${escapeHtml(item.distance)}</b></li>`,
      );
      this.els.dijkstraOut.innerHTML = rows.length
        ? `<ul class="dijkstra-list">${rows.join('')}</ul>`
        : hasStart
          ? emptyDest
          : empty;
    }
    if (!hasStart && this.els.toggleGraph) {
      this.els.toggleGraph.checked = false;
    }
  }

  renderPoints(start, destinations) {
    const rows = [];
    if (start) rows.push(this._pointRow(start, 'S', -1, destinations.length));

    destinations.forEach((point, index) => {
      rows.push(this._pointRow(point, String(index + 1), index, destinations.length));
    });

    if (!rows.length) {
      rows.push(
        '<li class="empty">Belum ada titik. Klik peta atau cari lokasi untuk memulai.</li>',
      );
    }

    if (this.els.pointsList) this.els.pointsList.innerHTML = rows.join('');
    if (this.els.pointsCount) {
      const total = (start ? 1 : 0) + destinations.length;
      this.els.pointsCount.textContent = `${total} titik`;
    }
  }

  _pointRow(point, label, index, destinationCount) {
    const isStart = point.type === 'start';
    const reorder =
      !isStart && destinationCount > 1
        ? `<button class="mini" data-action="up" data-id="${point.id}" ${
            index === 0 ? 'disabled' : ''
          } title="Naikkan">↑</button>
           <button class="mini" data-action="down" data-id="${point.id}" ${
             index === destinationCount - 1 ? 'disabled' : ''
           } title="Turunkan">↓</button>`
        : '';

    return `<li class="point ${isStart ? 'point--start' : ''}">
      <span class="point__badge">${escapeHtml(label)}</span>
      <span class="point__body">
        <span class="point__name" title="${escapeHtml(point.name)}">${escapeHtml(
          shortName(point.name),
        )}</span>
        <span class="point__meta">${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}</span>
      </span>
      <span class="point__actions">
        ${reorder}
        <button class="mini mini--danger" data-action="remove" data-id="${point.id}" title="Hapus">✕</button>
      </span>
    </li>`;
  }

  showToast(message, type = 'info') {
    if (!this.els.toast) return;
    this.els.toast.textContent = message;
    this.els.toast.className = `toast${type === 'error' ? ' toast--error' : ''}`;
    this.els.toast.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.els.toast.hidden = true;
    }, 3200);
  }
}
