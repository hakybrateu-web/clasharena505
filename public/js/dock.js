// Responsive HTML dock: leaderboard, live notifications and special attacks.
// Keeping these panels in CSS Grid/Flex avoids canvas text clipping and makes
// their layout independent of the 1080x1920 Phaser coordinate system.

function fmtK(n) {
  const value = Number(n) || 0;
  if (value >= 1000000) return `${(value / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(Math.round(value));
}

function element(tag, className, text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

export class Dock {
  constructor(cfg) {
    this.lbRows = document.getElementById('lbRows');
    this.spRows = document.getElementById('spRows');
    this.feedNode = document.getElementById('liveFeed');
    this.viewer = { state: 'idle' };
    this.feedUntil = 0;
    this._buildLeaderboard();
    this.rebuildLegend(cfg);
    this.updateViewers(this.viewer);
    window.svvDock = this;
    window.svvLiveFeed = (text) => this.feed(text);
  }

  _buildLeaderboard() {
    if (!this.lbRows) return;
    this.lbRows.replaceChildren();
    this.leaderRows = [];
    for (let i = 0; i < 5; i++) {
      const row = element('div', 'row');
      const rank = element('span', 'rank', `${i + 1}.`);
      const dot = element('span', 'dot red');
      const name = element('span', 'nm', '—');
      const value = element('span', 'val', '');
      row.append(rank, dot, name, value);
      this.lbRows.append(row);
      this.leaderRows.push({ row, dot, name, value });
    }
  }

  updateLeaderboard(rows) {
    if (!this.leaderRows) return;
    for (let i = 0; i < this.leaderRows.length; i++) {
      const view = this.leaderRows[i];
      const data = Array.isArray(rows) ? rows[i] : null;
      view.row.style.display = '';
      view.dot.style.display = data ? '' : 'none';
      view.dot.className = `dot ${data?.team === 'blue' ? 'blue' : 'red'}`;
      view.name.textContent = data ? String(data.name || '?').slice(0, 18) : '—';
      view.value.textContent = data ? fmtK(data.dmg) : '';
      view.row.title = data ? `${data.name || '?'} · ${data.team === 'blue' ? 'VUČIĆ' : 'SAIČIĆ'}` : '';
    }
  }

  rebuildLegend(cfg) {
    if (!this.spRows) return;
    const legend = Array.isArray(cfg?.gifts?.legend) ? cfg.gifts.legend : [];
    this.spRows.replaceChildren();
    this.specialRows = legend.slice(0, 8).map((item) => {
      const row = element('div', 'row');
      const icon = element('span', 'ico', String(item.name || item.special || '•').match(/^[^\p{L}\p{N}]+/u)?.[0] || '•');
      const label = element('span', 'lbl', String(item.name || item.special || '—').replace(/^[^\p{L}\p{N}]+/u, '').trim());
      const value = element('span', 'dia', item.minDiamonds ? `${fmtK(item.minDiamonds)}💠` : '');
      row.append(icon, label, value);
      row.title = String(item.name || item.special || '');
      this.spRows.append(row);
      return { row, label, value };
    });
    // A compact fallback keeps the panel useful before the first config arrives.
    if (!this.specialRows.length) {
      const row = element('div', 'row');
      row.append(element('span', 'lbl', 'POSEBNI NAPADI'));
      this.spRows.append(row);
    }
  }

  updateViewers(tt) {
    this.viewer = tt || { state: 'idle' };
    if (Date.now() >= this.feedUntil) this._renderViewerStatus();
  }

  _renderViewerStatus() {
    if (!this.feedNode) return;
    const tt = this.viewer || {};
    const parts = [];
    if (tt.sim) parts.push('🤖 SIM');
    if (tt.state === 'connected') parts.push(`● LIVE @${tt.username || ''}`);
    else if (tt.state === 'connecting') parts.push('○ POVEZIVANJE NA TIKTOK');
    else if (tt.state === 'waiting') parts.push(`○ ČEKAM LIVE @${tt.username || ''}`);
    else if (tt.state === 'error') parts.push('○ GREŠKA TIKTOK');
    else if (tt.state === 'disconnected') parts.push('○ VEZA PREKINUTA');
    else parts.push('○ TIKTOK NIJE SPOJEN');
    if (tt.viewerCount != null) parts.push(`👀 ${tt.viewerCount}`);
    if (tt.roomLikes) parts.push(`❤ ${tt.roomLikes}`);
    this.feedNode.textContent = parts.join('  ·  ');
    this.feedNode.title = this.feedNode.textContent;
  }

  feed(text) {
    if (!this.feedNode || !text) return;
    this.feedNode.textContent = String(text).slice(0, 100);
    this.feedNode.title = this.feedNode.textContent;
    this.feedUntil = Date.now() + 4500;
    clearTimeout(this._feedTimer);
    this._feedTimer = setTimeout(() => {
      this.feedUntil = 0;
      this._renderViewerStatus();
    }, 4600);
  }
}
