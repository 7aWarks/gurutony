(function () {
  'use strict';

  var SHOPS = null;

  function esc(s) {
    if (s === null || s === undefined) return '';
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function wardOf(s) {
    if (s.ward) return s.ward;
    var m = String(s.address || '').match(/(北九州市)?([^\s]{2,6}?[区市町村])/);
    return m ? m[2] : 'その他';
  }

  function areaLabel(s) {
    var w = wardOf(s);
    return s.town ? w + '・' + s.town : w;
  }

  function badgeHtml(s) {
    return s.visited
      ? '<span class="badge visited">実食</span>'
      : '<span class="badge unvisited">未訪問</span>';
  }

  function cardHtml(s) {
    var parts = [];
    parts.push('<button type="button" class="shop-card" data-shop-id="' + s.id + '">');
    parts.push('<span class="card-top"><h3>' + esc(s.name) + '</h3>' + badgeHtml(s) + '</span>');
    parts.push('<span class="meta">' + esc(areaLabel(s)) + '｜' + esc(s.category || s.genre || '') + '</span>');
    if (s.visited && s.menu) {
      parts.push('<span class="menu">🍽 ' + esc(s.menu) + (s.price ? '（' + s.price.toLocaleString() + '円）' : '') + '</span>');
    }
    if (!s.visited && s.features) {
      parts.push('<span class="feat">' + esc(s.features) + '</span>');
    }
    if (s.rating) {
      parts.push('<span class="rating">★ ' + s.rating + (s.reviewCount ? '（' + s.reviewCount + '件）' : '') + ' Google評価</span>');
    }
    parts.push('</button>');
    return parts.join('');
  }

  /* ---------- modal ---------- */
  var backdrop = document.getElementById('modal-backdrop');
  var modalContent = document.getElementById('modal-content');

  function row(label, value) {
    if (!value) return '';
    return '<tr><th>' + esc(label) + '</th><td>' + esc(value) + '</td></tr>';
  }

  function openShop(id) {
    var s = null;
    for (var i = 0; i < SHOPS.length; i++) if (SHOPS[i].id === id) { s = SHOPS[i]; break; }
    if (!s || !backdrop) return;
    var html = '<h2>' + esc(s.name) + '</h2>';
    html += '<p style="margin-top:6px">' + badgeHtml(s) +
      '<span style="margin-left:8px;color:var(--ink-soft);font-size:.88rem">' +
      esc(areaLabel(s)) + '｜' + esc(s.category || '') + (s.genre && s.genre !== s.category ? '（' + esc(s.genre) + '）' : '') + '</span></p>';
    html += '<table class="detail-table">';
    html += row('住所', s.address);
    if (s.visited) {
      html += row('食べたメニュー', s.menu);
      html += row('実価格', s.price ? s.price.toLocaleString() + '円' : null);
      html += row('訪問日', s.visitDate);
      html += row('投稿数', s.postCount ? s.postCount + '件（昼メシ余談）' : null);
    } else {
      html += row('特徴', s.features);
    }
    html += row('営業時間', s.hours);
    html += row('定休日', s.closedDays);
    html += row('価格帯', s.priceRange);
    if (s.rating) html += row('Google評価', '★ ' + s.rating + (s.reviewCount ? '（' + s.reviewCount + '件）' : ''));
    html += '</table>';
    if (s.visited) {
      html += '<p style="font-size:.85rem;color:var(--ink-soft);margin-top:10px">このお店は運営「昼メシ余談」が実際に訪問・飲食した実食店です。</p>';
    } else {
      html += '<p style="font-size:.85rem;color:var(--ink-soft);margin-top:10px">このお店は運営未訪問のため、店舗情報のみを掲載しています（味の感想は掲載していません）。</p>';
    }
    if (s.gmapUrl) {
      html += '<a class="gmap-btn" href="' + esc(s.gmapUrl) + '" target="_blank" rel="noopener">Googleマップで見る</a>';
    }
    modalContent.innerHTML = html;
    backdrop.classList.add('open');
    backdrop.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeShop() {
    if (!backdrop) return;
    backdrop.classList.remove('open');
    backdrop.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  if (backdrop) {
    document.getElementById('modal-close').addEventListener('click', closeShop);
    backdrop.addEventListener('click', function (e) { if (e.target === backdrop) closeShop(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeShop(); });
    document.addEventListener('click', function (e) {
      var card = e.target.closest('[data-shop-id]');
      if (card) openShop(parseInt(card.getAttribute('data-shop-id'), 10));
    });
  }

  /* ---------- data ---------- */
  function loadShops() {
    return fetch('data/shops.json')
      .then(function (r) { if (!r.ok) throw new Error('load failed'); return r.json(); })
      .then(function (data) { SHOPS = data; return data; });
  }

  function countsBy(keyFn) {
    var map = {};
    SHOPS.forEach(function (s) { var k = keyFn(s); map[k] = (map[k] || 0) + 1; });
    return Object.keys(map).map(function (k) { return { name: k, count: map[k] }; })
      .sort(function (a, b) { return b.count - a.count; });
  }

  /* ---------- top page ---------- */
  function initTop() {
    var total = SHOPS.length;
    var visited = SHOPS.filter(function (s) { return s.visited; });
    var areas = countsBy(wardOf).length;
    document.getElementById('stat-total').textContent = total + '店';
    document.getElementById('stat-visited').textContent = visited.length + '店';
    document.getElementById('stat-areas').textContent = areas;

    var pickup = visited.slice().sort(function (a, b) {
      return String(b.visitDate || '').localeCompare(String(a.visitDate || ''));
    }).slice(0, 8);
    document.getElementById('pickup-grid').innerHTML = pickup.map(cardHtml).join('');

    document.getElementById('area-chips').innerHTML = countsBy(wardOf).map(function (a) {
      return '<a class="chip" href="shops.html?ward=' + encodeURIComponent(a.name) + '">' +
        esc(a.name) + '<span class="cnt">' + a.count + '店</span></a>';
    }).join('');

    document.getElementById('category-chips').innerHTML = countsBy(function (s) { return s.category; }).map(function (c) {
      return '<a class="chip" href="shops.html?category=' + encodeURIComponent(c.name) + '">' +
        esc(c.name) + '<span class="cnt">' + c.count + '店</span></a>';
    }).join('');
  }

  /* ---------- shops page ---------- */
  function initShops() {
    var qEl = document.getElementById('f-query');
    var wardEl = document.getElementById('f-ward');
    var catEl = document.getElementById('f-category');
    var visitedEl = document.getElementById('f-visited');
    var sortEl = document.getElementById('f-sort');
    var grid = document.getElementById('shop-grid');
    var countEl = document.getElementById('result-count');
    var noResult = document.getElementById('no-result');

    countsBy(wardOf).forEach(function (a) {
      var o = document.createElement('option'); o.value = a.name; o.textContent = a.name + '（' + a.count + '）';
      wardEl.appendChild(o);
    });
    countsBy(function (s) { return s.category; }).forEach(function (c) {
      var o = document.createElement('option'); o.value = c.name; o.textContent = c.name + '（' + c.count + '）';
      catEl.appendChild(o);
    });

    var params = new URLSearchParams(window.location.search);
    if (params.get('q')) qEl.value = params.get('q');
    if (params.get('ward')) wardEl.value = params.get('ward');
    if (params.get('category')) catEl.value = params.get('category');
    if (params.get('visited') === '1') visitedEl.checked = true;

    function apply() {
      var q = qEl.value.trim().toLowerCase();
      var ward = wardEl.value;
      var cat = catEl.value;
      var onlyVisited = visitedEl.checked;
      var sort = sortEl.value;

      var list = SHOPS.filter(function (s) {
        if (onlyVisited && !s.visited) return false;
        if (ward && wardOf(s) !== ward) return false;
        if (cat && s.category !== cat) return false;
        if (q) {
          var hay = [s.name, s.genre, s.category, s.ward, s.town, s.address, s.menu, s.features]
            .filter(Boolean).join(' ').toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      list.sort(function (a, b) {
        if (sort === 'rating') return (b.rating || 0) - (a.rating || 0);
        if (sort === 'newvisit') return String(b.visitDate || '').localeCompare(String(a.visitDate || ''));
        if (sort === 'name') return a.name.localeCompare(b.name, 'ja');
        // pickup: visited first, then visitDate desc, then rating desc
        if (a.visited !== b.visited) return a.visited ? -1 : 1;
        var d = String(b.visitDate || '').localeCompare(String(a.visitDate || ''));
        if (d !== 0) return d;
        return (b.rating || 0) - (a.rating || 0);
      });

      grid.innerHTML = list.map(cardHtml).join('');
      noResult.style.display = list.length ? 'none' : 'block';
      var vCount = list.filter(function (s) { return s.visited; }).length;
      countEl.innerHTML = '<strong>' + list.length + '店</strong>（うち実食 ' + vCount + '店）／ 全' + SHOPS.length + '店中';
    }

    [qEl, wardEl, catEl, visitedEl, sortEl].forEach(function (el) {
      el.addEventListener('input', apply);
      el.addEventListener('change', apply);
    });
    apply();
  }

  document.addEventListener('DOMContentLoaded', function () {
    loadShops().then(function () {
      if (document.getElementById('pickup-grid')) initTop();
      if (document.getElementById('shop-grid')) initShops();
    }).catch(function () {
      var el = document.getElementById('result-count') || document.getElementById('pickup-grid');
      if (el) el.textContent = 'データの読み込みに失敗しました。ページを再読み込みしてください。';
    });
  });
})();
