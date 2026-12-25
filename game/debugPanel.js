const ANOMALY_OPTIONS = [
  { id: 'normal', label: '無異常 / 正常回合' },
  { id: 'red_lights', label: '紅燈變異' },
  { id: 'flipped_signs', label: '招牌倒掛' },
  { id: 'blue_power_scoreboard', label: '藍色大螢幕（Blue Power / FA）' },
  { id: 'blackout_elevator', label: '關燈停電變異' },
  { id: 'dancing_coach', label: '指導教練區黑影投手' },
  { id: 'trash_cans_outer', label: '垃圾桶移至外柱' },
  { id: 'net_gone_baseballs', label: '護網消失＋飛來棒球' },
  { id: 'extra_trash_can', label: '垃圾桶多一個' },
  { id: 'service_desk_figure', label: '服務台有人' },
  { id: 'outfield_light_tower_on', label: '外野燈柱亮起' },
  { id: 'floor_pattern_blue', label: '地板花色變異（藍格）' },
  { id: 'heavy_thunderstorm', label: '大雷雨天氣' },
  { id: 'burning_trash_can', label: '垃圾桶燒起來' },
  { id: 'outfield_sitting_person', label: '外野有人坐著看手機' },
  { id: 'sweeping_worker', label: '背對玩家的掃地人' },
  { id: 'beard_chen_santa', label: '鬍鬚陳變聖誕老人' },
  { id: 'sign_swap_circle', label: '小圓形燈箱錯置' },
  { id: 'store_open_red', label: '閉場後偷開的紅光店面' },
  { id: 'tv_static_alert', label: '走廊電視緊急廣播雜訊' },
  { id: 'light_show_phase1', label: '燈光秀' },
];

const ANOMALY_NAME_MAP = Object.fromEntries(ANOMALY_OPTIONS.map((o) => [o.id, o.label]));

/**
 * Mounts a collapsible local-only Debug Mode floating panel.
 * Dynamically imported exclusively when `import.meta.env.DEV` is true.
 */
export function mountDebugPanel(gameLoop, cameraDebug) {
  if (!import.meta.env.DEV) return;

  const style = document.createElement('style');
  style.textContent = `
    #debugPanel {
      position: fixed;
      top: 12px;
      right: 12px;
      z-index: 40;
      width: 272px;
      background: rgba(15, 23, 42, 0.92);
      color: #e2e8f0;
      border: 1px solid rgba(56, 189, 248, 0.45);
      border-radius: 10px;
      font-family: "Noto Sans TC", system-ui, sans-serif;
      font-size: 12px;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.48);
      overflow: hidden;
      pointer-events: auto;
      user-select: text;
    }
    #debugPanelHeader {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 10px;
      background: rgba(30, 41, 59, 0.95);
      border-bottom: 1px solid rgba(148, 163, 184, 0.2);
      font-weight: 700;
      color: #38bdf8;
      cursor: pointer;
    }
    #debugPanel.collapsed #debugPanelBody {
      display: none;
    }
    #debugPanelBody {
      padding: 10px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .dbg-row {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      line-height: 1.4;
    }
    .dbg-label {
      color: #94a3b8;
      flex-shrink: 0;
    }
    .dbg-val {
      color: #f8fafc;
      font-weight: 600;
      text-align: right;
      word-break: break-all;
    }
    .dbg-val.is-anomaly {
      color: #fbbf24;
    }
    .dbg-val.is-normal {
      color: #4ade80;
    }
    #debugPanelBody select,
    #debugPanelBody input {
      width: 100%;
      padding: 5px 7px;
      border-radius: 6px;
      border: 1px solid rgba(148, 163, 184, 0.35);
      background: #0f172a;
      color: #f8fafc;
      font-size: 12px;
      box-sizing: border-box;
    }
    #debugApplyBtn {
      width: 100%;
      padding: 7px 10px;
      border: none;
      border-radius: 6px;
      background: #0284c7;
      color: #ffffff;
      font-weight: 700;
      font-size: 12px;
      cursor: pointer;
    }
    #debugApplyBtn:hover {
      background: #0ea5e9;
    }
  `;
  document.head.appendChild(style);

  const panel = document.createElement('div');
  panel.id = 'debugPanel';
  panel.innerHTML = `
    <div id="debugPanelHeader">
      <span>DEBUG MODE（僅本機開發）</span>
      <span id="debugToggleText">收合</span>
    </div>
    <div id="debugPanelBody">
      <div class="dbg-row">
        <span class="dbg-label">當前局數</span>
        <span class="dbg-val" id="dbgInning">-</span>
      </div>
      <div class="dbg-row">
        <span class="dbg-label">異常回合</span>
        <span class="dbg-val" id="dbgIsAnomaly">-</span>
      </div>
      <div class="dbg-row">
        <span class="dbg-label">異常事件</span>
        <span class="dbg-val" id="dbgAnomalyName">-</span>
      </div>
      <div class="dbg-row">
        <span class="dbg-label">異常 ID</span>
        <span class="dbg-val" id="dbgAnomalyId">-</span>
      </div>
      <div class="dbg-row">
        <span class="dbg-label">FPS</span>
        <span class="dbg-val" id="dbgFps">-</span>
      </div>
      <hr style="border:none;border-top:1px solid rgba(148,163,184,0.18);margin:2px 0;" />
      <label class="dbg-label" for="dbgSelect">強制指定下一個事件</label>
      <select id="dbgSelect">
        ${ANOMALY_OPTIONS.map((o) => `<option value="${o.id}">${o.label} (${o.id})</option>`).join('')}
      </select>
      <div class="dbg-row" style="align-items:center;">
        <label class="dbg-label" for="dbgInningInput">指定局數 (1-9)</label>
        <input id="dbgInningInput" type="number" min="1" max="9" value="2" style="width:68px;" />
      </div>
      <button id="debugApplyBtn" type="button">強制切換並重置回合</button>
      <hr style="border:none;border-top:1px solid rgba(148,163,184,0.18);margin:2px 0;" />
      <div class="dbg-row" style="align-items:center;">
        <label class="dbg-label" for="dbgMarqueeScale">手機跑馬燈縮放</label>
        <span class="dbg-val" id="dbgMarqueeScaleVal">0.72</span>
      </div>
      <input id="dbgMarqueeScale" type="range" min="0.45" max="1.20" step="0.02" value="0.72" style="padding:0;" />
      <div class="dbg-row" style="align-items:center;">
        <label class="dbg-label" for="dbgPortraitFov">手機直式水平 FOV</label>
        <span class="dbg-val" id="dbgPortraitFovVal">60°</span>
      </div>
      <input id="dbgPortraitFov" type="range" min="55" max="100" step="1" value="60" style="padding:0;" />
      <div class="dbg-row" style="align-items:center;">
        <label class="dbg-label" for="dbgMobileBoost">手機正常走道亮度</label>
        <span class="dbg-val" id="dbgMobileBoostVal">1.90x</span>
      </div>
      <input id="dbgMobileBoost" type="range" min="1.0" max="3.5" step="0.1" value="1.9" style="padding:0;" />
      <div class="dbg-row" style="align-items:center;">
        <label class="dbg-label" for="dbgMobileFieldBoost">手機球場內亮度</label>
        <span class="dbg-val" id="dbgMobileFieldBoostVal">1.80x</span>
      </div>
      <input id="dbgMobileFieldBoost" type="range" min="1.0" max="3.5" step="0.1" value="1.8" style="padding:0;" />
    </div>
  `;

  // Prevent clicks/touches on the Debug Panel from triggering Pointer Lock or mobile touch zones
  for (const evt of ['click', 'mousedown', 'pointerdown', 'touchstart']) {
    panel.addEventListener(evt, (e) => e.stopPropagation());
  }
  document.body.appendChild(panel);

  const header = panel.querySelector('#debugPanelHeader');
  const toggleText = panel.querySelector('#debugToggleText');
  const inningEl = panel.querySelector('#dbgInning');
  const isAnomalyEl = panel.querySelector('#dbgIsAnomaly');
  const anomalyNameEl = panel.querySelector('#dbgAnomalyName');
  const anomalyIdEl = panel.querySelector('#dbgAnomalyId');
  const fpsEl = panel.querySelector('#dbgFps');
  const selectEl = panel.querySelector('#dbgSelect');
  const inningInputEl = panel.querySelector('#dbgInningInput');
  const applyBtn = panel.querySelector('#debugApplyBtn');
  const marqueeSlider = panel.querySelector('#dbgMarqueeScale');
  const marqueeValEl = panel.querySelector('#dbgMarqueeScaleVal');
  const portraitFovSlider = panel.querySelector('#dbgPortraitFov');
  const portraitFovValEl = panel.querySelector('#dbgPortraitFovVal');
  const mobileBoostSlider = panel.querySelector('#dbgMobileBoost');
  const mobileBoostValEl = panel.querySelector('#dbgMobileBoostVal');
  const mobileFieldSlider = panel.querySelector('#dbgMobileFieldBoost');
  const mobileFieldValEl = panel.querySelector('#dbgMobileFieldBoostVal');

  mobileBoostSlider.addEventListener('input', () => {
    const v = parseFloat(mobileBoostSlider.value);
    mobileBoostValEl.textContent = `${v.toFixed(2)}x`;
    gameLoop.setMobileCorridorBoostFactor?.(v);
  });

  mobileFieldSlider.addEventListener('input', () => {
    const v = parseFloat(mobileFieldSlider.value);
    mobileFieldValEl.textContent = `${v.toFixed(2)}x`;
    gameLoop.setMobileFieldBoostFactor?.(v);
  });

  marqueeSlider.addEventListener('input', () => {
    const v = parseFloat(marqueeSlider.value);
    marqueeValEl.textContent = v.toFixed(2);
    gameLoop.setMarqueeScale(v);
  });

  if (cameraDebug) {
    const initFov = cameraDebug.getPortraitHFov();
    portraitFovSlider.value = String(initFov);
    portraitFovValEl.textContent = `${initFov}°`;
    portraitFovSlider.addEventListener('input', () => {
      const v = parseFloat(portraitFovSlider.value);
      portraitFovValEl.textContent = `${v}°`;
      cameraDebug.setPortraitHFov(v);
    });
  }

  header.addEventListener('click', () => {
    const collapsed = panel.classList.toggle('collapsed');
    toggleText.textContent = collapsed ? '展開' : '收合';
  });

  function refresh() {
    const s = gameLoop.getDebugState();
    inningEl.textContent = `第 ${s.inning} / 9 局 (${s.phase})`;
    isAnomalyEl.textContent = s.hasAnomaly ? '是（有異常）' : '否（正常）';
    isAnomalyEl.className = `dbg-val ${s.hasAnomaly ? 'is-anomaly' : 'is-normal'}`;
    if (s.hasAnomaly && s.anomalyId) {
      anomalyNameEl.textContent = ANOMALY_NAME_MAP[s.anomalyId] || s.anomalyId;
      anomalyIdEl.textContent = `${s.anomalyId} [${s.anomalyScope}]`;
    } else {
      anomalyNameEl.textContent = '無（正常回合）';
      anomalyIdEl.textContent = 'none';
    }
  }

  applyBtn.addEventListener('click', () => {
    const targetId = selectEl.value;
    const rawInning = parseInt(inningInputEl.value, 10);
    const targetInning = Number.isFinite(rawInning) ? Math.min(9, Math.max(1, rawInning)) : undefined;
    gameLoop.forceRound(targetId, targetInning);
    refresh();
  });

  refresh();
  setInterval(refresh, 200);

  let fpsFrames = 0;
  let fpsLast = performance.now();
  function trackFps(now) {
    fpsFrames += 1;
    if (now - fpsLast >= 500) {
      const fps = Math.round((fpsFrames * 1000) / (now - fpsLast));
      fpsEl.textContent = `${fps}`;
      fpsFrames = 0;
      fpsLast = now;
    }
    requestAnimationFrame(trackFps);
  }
  requestAnimationFrame(trackFps);
}
