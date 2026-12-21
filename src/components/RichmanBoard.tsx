import React, { useEffect, useRef, useState } from 'react';
import { BOARD_H, BOARD_W, KANTO_NODES, NODE_BY_ID, RichmanNode } from '../data/mapKanto';
import { getPokemonArt, TYPE_META } from '../data/pokemon';
import { IMAGE_CACHE } from '../engine/assetPreloader';
import { getActiveMap } from '../data/maps';
import { GameState } from '../types/game';

interface RichmanBoardProps {
  state: GameState;
  movingAnim: {
    playerId: string;
    fromNodeId: number;
    toNodeId: number;
    progress: number;
  } | null;
  onChooseFork?: (targetNodeId: number) => void;
  onInspectProperty?: (nodeId: number) => void;
}

const STATIC_SPRITES: Record<string, string> = {
  backdrop: './assets/bg/kanto_island.jpg',
  backdrop_johto: './assets/bg/johto_island.jpg',
  // Gym Big Plot 4-stage progression (Empty Plaza -> Lv.1 -> Lv.2 -> Lv.3 Championship Stadium!)
  gym_lv0: './assets/buildings/gym_lv0.png',
  gym_lv1: './assets/buildings/gym_lv1.png',
  gym_lv2: './assets/buildings/gym_lv2.png',
  gym_lv3: './assets/buildings/gym_lv3.png',
  // City Small Plot 3-stage progression (Lv.1 Cottage -> Lv.2 Inn -> Lv.3 Towering Dept!)
  city_lv1: './assets/buildings/house.png',
  city_lv2: './assets/buildings/inn.png',
  city_lv3: './assets/buildings/dept.png',
  // Functional Landmarks
  lab: './assets/buildings/lab.png',
  center: './assets/buildings/center.png',
  mart: './assets/buildings/mart.png',
  safari: './assets/buildings/safari.png',
  trade: './assets/buildings/trade.png',
  shrine: './assets/buildings/shrine.png',
  league: './assets/buildings/league.png',
  fence: './assets/props/fence.png',
  flower_sign: './assets/props/flower_sign.png',
  roadblock: './assets/props/roadblock.png',
};

function tilePalette(node: RichmanNode): { bg: string; rim: string; tag: string } {
  switch (node.type) {
    case 'start':
      return { bg: '#D1837B', rim: '#FAF6EE', tag: 'START' };
    case 'gym': {
      const m = node.gymType ? TYPE_META[node.gymType] : TYPE_META.normal;
      return { bg: m.color, rim: '#F2E2B8', tag: '道館' };
    }
    case 'town':
      return { bg: '#8CB4C9', rim: '#FAF6EE', tag: '空地' };
    case 'wild':
      return { bg: '#8EB395', rim: '#EEF4EC', tag: '草叢' };
    case 'safari':
      return { bg: '#9CB37E', rim: '#F2E6BE', tag: '樂園' };
    case 'center':
      return { bg: '#D8969E', rim: '#FAF6EE', tag: '中心' };
    case 'mart':
      return { bg: '#7E9BB8', rim: '#FAF6EE', tag: '商店' };
    case 'trade':
      return { bg: '#82B0B5', rim: '#FAF6EE', tag: '交換' };
    case 'fortune':
      return { bg: '#AE9AC2', rim: '#F2E4BC', tag: '?' };
    case 'shrine':
      return { bg: '#CE9BB1', rim: '#F2E4BC', tag: '神殿' };
    case 'league':
      return { bg: '#D6B274', rim: '#FAF3DF', tag: '聯盟' };
  }
}

export const RichmanBoard: React.FC<RichmanBoardProps> = ({
  state,
  movingAnim,
  onChooseFork,
  onInspectProperty,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const miniRef = useRef<HTMLCanvasElement | null>(null);
  // Share global pre-decoded IMAGE_CACHE so buildings & trainers draw immediately on Frame 1!
  const imgsRef = useRef<Record<string, HTMLImageElement>>(IMAGE_CACHE);
  const stateRef = useRef(state);
  const movingRef = useRef(movingAnim);
  stateRef.current = state;
  movingRef.current = movingAnim;

  const [overview, setOverview] = useState(false);
  const overviewRef = useRef(false);
  overviewRef.current = overview;

  // Track building upgrades for full Richman-4 construction worker crew animation!
  const prevLevelsRef = useRef<Record<number, number>>({});
  const upgradeBurstRef = useRef<Record<number, { start: number; fromLv: number; toLv: number }>>({});

  useEffect(() => {
    const now = performance.now();
    for (const [nidStr, prop] of Object.entries(state.properties)) {
      const nid = Number(nidStr);
      const rank = prop.ownerId ? prop.level : 0;
      const prev = prevLevelsRef.current[nid];
      if (prev !== undefined && rank > prev) {
        upgradeBurstRef.current[nid] = { start: now, fromLv: prev, toLv: rank };
      }
      prevLevelsRef.current[nid] = rank;
    }
  }, [state.properties]);

  // Camera (smooth follow in Richman-4 comfortable scale ~0.95, or full-island overview!)
  const firstNode = NODE_BY_ID[state.players[state.turnIndex]?.nodeId ?? 0] || NODE_BY_ID[0];
  // Phone landscape (matches the max-height:520px CSS media): start zoomed
  // out so the board reads as a map, not a close-up. Desktop unchanged.
  const phoneLandscape = typeof window !== 'undefined' && window.innerHeight <= 520 && window.innerWidth > window.innerHeight;
  const initialZoom = phoneLandscape ? Math.max(0.38, Math.min(0.48, window.innerWidth / 2000)) : 0.96;
  const camRef = useRef({
    x: firstNode.x,
    y: firstNode.y,
    targetX: firstNode.x,
    targetY: firstNode.y,
    zoom: initialZoom,
    targetZoom: initialZoom,
    manualUntil: 0,
  });

  const dragRef = useRef({
    dragging: false,
    sx: 0,
    sy: 0,
    cx: 0,
    cy: 0,
    moved: false,
  });

  // Preload all illustrated sprites + full-body chibi trainers + Pokémon art
  useEffect(() => {
    const load = (k: string, src: string) => {
      if (imgsRef.current[k]) return;
      const im = new Image();
      im.src = src;
      imgsRef.current[k] = im;
    };
    for (const [k, src] of Object.entries(STATIC_SPRITES)) load(k, src);
    for (const p of state.players) {
      load(`chibi_${p.trainerId}`, `./assets/trainers-chibi/${p.trainerId}.png`);
      for (const m of p.pokemon) load(`p_${m.speciesId}`, getPokemonArt(m.speciesId));
    }
  }, [state.players]);

  // Camera follow active player
  useEffect(() => {
    const active = state.players[state.turnIndex];
    if (!active || overviewRef.current) return;
    if (Date.now() < camRef.current.manualUntil && !movingAnim) return;

    if (movingAnim && movingAnim.playerId === active.id) {
      const a = NODE_BY_ID[movingAnim.fromNodeId];
      const b = NODE_BY_ID[movingAnim.toNodeId];
      if (a && b) {
        camRef.current.targetX = a.x + (b.x - a.x) * movingAnim.progress;
        camRef.current.targetY = a.y + (b.y - a.y) * movingAnim.progress;
      }
    } else {
      const n = NODE_BY_ID[active.nodeId];
      if (n) {
        camRef.current.targetX = n.x;
        camRef.current.targetY = n.y - 20;
      }
    }
  }, [state.turnIndex, state.players, movingAnim, overview]);

  // Track facing direction per trainer
  const facingRef = useRef<Record<string, number>>({});

  // Main 60fps Richman-4 Illustrated Board Loop
  useEffect(() => {
    let raf = 0;

    const render = (now: number) => {
      raf = requestAnimationFrame(render);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const st = stateRef.current;
      const mov = movingRef.current;
      const imgs = imgsRef.current;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const cw = Math.max(1, Math.floor(rect.width * dpr));
      const ch = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }

      const vw = rect.width;
      const vh = rect.height;

      // Target overview vs follow zoom
      const fitZoom = Math.min(vw / BOARD_W, vh / BOARD_H) * 1.04;
      const cam = camRef.current;
      if (overviewRef.current) {
        cam.targetX = BOARD_W / 2;
        cam.targetY = BOARD_H / 2;
        cam.targetZoom = Math.max(0.38, fitZoom);
      } else if (Date.now() > cam.manualUntil) {
        // Phone landscape dedicated: ~0.45 at 915px wide. The previous
        // ~0.59 still read as a close-up once HUD sat on top; 0.45 shows
        // roughly a third of the island. Desktop formula untouched.
        const phone = window.innerHeight <= 520 && window.innerWidth > window.innerHeight;
        cam.targetZoom = phone
          ? Math.max(0.38, Math.min(0.48, vw / 2000))
          : Math.max(0.82, Math.min(1.12, vw / 1320));
      }

      cam.x += (cam.targetX - cam.x) * 0.12;
      cam.y += (cam.targetY - cam.y) * 0.12;
      cam.zoom += (cam.targetZoom - cam.zoom) * 0.12;

      // Clamp camera cleanly inside the painted Kanto ocean frame
      const halfW = vw / (2 * cam.zoom);
      const halfH = vh / (2 * cam.zoom);
      cam.x = BOARD_W > halfW * 2 ? Math.max(halfW, Math.min(BOARD_W - halfW, cam.x)) : BOARD_W / 2;
      cam.y = BOARD_H > halfH * 2 ? Math.max(halfH, Math.min(BOARD_H - halfH, cam.y)) : BOARD_H / 2;

      const ctx = canvas.getContext('2d')!;
      ctx.save();
      ctx.scale(dpr, dpr);

      // Morandi pastel mist-blue ocean fill matching kanto_island.jpg
      ctx.fillStyle = '#B8D1DC';
      ctx.fillRect(0, 0, vw, vh);

      ctx.translate(vw / 2, vh / 2);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);

      // 1. Hand-Painted Kanto Scenic Island Backdrop!
      const isKanto = getActiveMap().id !== 'johto';
      const bg = isKanto ? imgs.backdrop : imgs.backdrop_johto;
      if (bg && bg.complete && bg.naturalWidth > 0) {
        ctx.save();
        if (isKanto) ctx.filter = 'saturate(0.78) brightness(1.05) contrast(0.94)';
        ctx.drawImage(bg, 0, 0, BOARD_W, BOARD_H);
        ctx.restore();
        if (isKanto) { ctx.fillStyle='rgba(246,241,231,0.16)'; ctx.fillRect(0,0,BOARD_W,BOARD_H); }
      }

      // 2. Clean Richman-4 Road Ribbon connecting consecutive tiles + Plot Link Connectors!
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Road outer border & sunlit sandy cobblestone path
      const strokeRoad = (w: number, color: string) => {
        ctx.lineWidth = w;
        ctx.strokeStyle = color;
        for (const n of KANTO_NODES) {
          for (const nxt of n.next) {
            const t = NODE_BY_ID[nxt];
            if (!t) continue;
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(t.x, t.y);
            ctx.stroke();
          }
        }
      };
      if (isKanto) { strokeRoad(44,'rgba(59,53,50,0.20)'); strokeRoad(38,'#E7DCC4'); strokeRoad(30,'#F7F0DF'); } else { strokeRoad(68, 'rgba(59, 53, 50, 0.34)'); strokeRoad(58, '#DDD0B6'); strokeRoad(46, '#F4ECE0'); }

      // Subtle stone walkway linking each road tile to its adjacent City/Gym Plot
      ctx.lineWidth = 22;
      ctx.strokeStyle = 'rgba(235, 224, 203, 0.88)';
      for (const n of KANTO_NODES) {
        if (n.plotPos) {
          ctx.beginPath();
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(n.plotPos.x, n.plotPos.y + 12);
          ctx.stroke();
        }
      }
      ctx.restore();

      // 3. Richman-4 Crisp Rounded-Square Stepping Tiles (1 Tile = 1 Step!)
      const activePlayer = st.players[st.turnIndex];
      const forkSet = st.modal?.type === 'fork' ? new Set(st.modal.options) : null;

      for (const n of KANTO_NODES) {
        const pal = tilePalette(n);
        const prop = st.properties[n.id];
        const owner = prop?.ownerId ? st.players.find((p) => p.id === prop.ownerId) : null;
        const isCurrent = activePlayer && activePlayer.nodeId === n.id;
        const isFork = forkSet?.has(n.id);

        const tw = isKanto ? 58 : 64;
        const th = isKanto ? 38 : 46;

        // Soft drop shadow
        ctx.fillStyle = 'rgba(30, 42, 18, 0.35)';
        ctx.beginPath();
        ctx.roundRect(n.x - tw / 2, n.y - th / 2 + 6, tw, th, 14);
        ctx.fill();

        // Active / Fork pulsing highlight halo
        if (isCurrent || isFork) {
          const pulse = 1 + Math.sin(now * 0.008) * 0.08;
          ctx.strokeStyle = isFork ? '#FDE047' : '#38BDF8';
          ctx.lineWidth = isFork ? 6 : 4.5;
          ctx.beginPath();
          ctx.roundRect(
            n.x - (tw / 2) * pulse - 4,
            n.y - (th / 2) * pulse - 4,
            tw * pulse + 8,
            th * pulse + 8,
            18,
          );
          ctx.stroke();
        }

        // Tile 3D lower rim
        ctx.fillStyle = owner ? owner.color : isKanto ? '#CBBFA6' : '#5B4326';
        ctx.beginPath();
        ctx.roundRect(n.x - tw / 2, n.y - th / 2 + 3, tw, th, 13);
        ctx.fill();

        // Tile white border frame
        ctx.fillStyle = owner ? owner.color : pal.rim;
        ctx.beginPath();
        ctx.roundRect(n.x - tw / 2, n.y - th / 2, tw, th, 13);
        ctx.fill();

        // Tile inner color face
        ctx.fillStyle = isKanto ? '#FAF6EE' : pal.bg;
        ctx.beginPath();
        ctx.roundRect(n.x - tw / 2 + 4, n.y - th / 2 + 4, tw - 8, th - 8, 9);
        ctx.fill();

        // Gloss highlight
        ctx.fillStyle = 'rgba(255,255,255,0.24)';
        ctx.beginPath();
        ctx.roundRect(n.x - tw / 2 + 6, n.y - th / 2 + 5, tw - 12, 13, 6);
        ctx.fill();

        // Crisp readable tile tag (or level stars if owned)
        ctx.fillStyle = isKanto ? pal.bg : '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (n.type === 'fortune') {
          ctx.font = '900 22px sans-serif';
          ctx.fillText('?', n.x, n.y + 1);
        } else if (owner && prop) {
          ctx.font = '900 14px sans-serif';
          ctx.fillStyle = isKanto ? '#B8894A' : '#FEF08A';
          ctx.fillText('★'.repeat(prop.level), n.x, n.y + 1);
        } else {
          ctx.font = '900 13px "Noto Sans TC", sans-serif';
          ctx.fillText(pal.tag, n.x, n.y + 1);
        }

        // Clickable Fork Arrow Badge
        if (isFork) {
          const bob = Math.sin(now * 0.009) * 6;
          ctx.fillStyle = '#F59E0B';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(n.x - 48, n.y - 68 + bob, 96, 30, 15);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '900 13px "Noto Sans TC", sans-serif';
          ctx.fillText('走這邊 ▸', n.x, n.y - 53 + bob);
        }

        // Comic Roadblock Trap Sprite on road tile!
        if (st.roadblocks?.includes(n.id)) {
          const rbImg = imgs.roadblock;
          if (rbImg && rbImg.complete && rbImg.naturalWidth > 0) {
            const bob = Math.sin(now * 0.01) * 3;
            ctx.drawImage(rbImg, n.x - 32, n.y - 44 + bob, 64, 52);
          }
        }
      }

      // 4. Y-SORTED PLOTS, UPGRADEABLE BUILDINGS (Lv0 -> Lv1 -> Lv2 -> Lv3!) & FULL-BODY TRAINERS!
      type DrawItem = { y: number; draw: () => void };
      const drawList: DrawItem[] = [];

      for (const n of KANTO_NODES) {
        if (!n.plotPos) continue;
        const px = isKanto ? n.x + (n.plotPos.x - n.x) * 0.62 : n.plotPos.x;
        const py = isKanto ? n.y + (n.plotPos.y - n.y) * 0.62 : n.plotPos.y;
        const prop = st.properties[n.id];
        const owner = prop?.ownerId ? st.players.find((p) => p.id === prop.ownerId) : null;
        const burst = upgradeBurstRef.current[n.id];
        const burstAge = burst ? (now - burst.start) / 1000 : 99;
        const isConstructing = burstAge < 2.2;
        const isHammerPhase = burstAge < 1.15;
        const displayLv = isHammerPhase && burst ? burst.fromLv : owner && prop ? prop.level : 0;
        let scaleX = 1;
        let scaleY = 1;
        let shakeX = 0;
        if (isConstructing) {
          if (isHammerPhase) {
            const beat = Math.sin(burstAge * Math.PI * 9);
            shakeX = beat * 3.5;
            scaleX = 1 + Math.abs(beat) * 0.04;
            scaleY = 1 - Math.abs(beat) * 0.04;
          } else {
            const u = Math.min(1, (burstAge - 1.15) / 0.55);
            const spring = Math.sin(u * Math.PI * 2.2) * Math.exp(-u * 3.5);
            scaleY = 1 + spring * 0.28;
            scaleX = 1 - spring * 0.16;
          }
        }

        drawList.push({
          y: py + 24,
          draw: () => {
            ctx.save();
            ctx.translate(px + shakeX, py + 22);
            ctx.scale(scaleX, scaleY);

            if (n.type === 'gym') {
              // === GYM BIG PLOT: Empty Poké Ball Stone Plaza -> Lv1 -> Lv2 -> Lv3 Championship Dome! ===
              const lvKey = displayLv > 0 ? `gym_lv${displayLv}` : 'gym_lv0';
              const gImg = imgs[lvKey];
              const targetW = displayLv > 0 ? 196 : 172;
              // Ground shadow
              ctx.fillStyle = 'rgba(20, 40, 14, 0.25)';
              ctx.beginPath();
              ctx.ellipse(0, 6, targetW * 0.44, 24, 0, 0, Math.PI * 2);
              ctx.fill();

              if (gImg && gImg.complete && gImg.naturalWidth > 0) {
                const h = targetW * (gImg.naturalHeight / gImg.naturalWidth);
                ctx.drawImage(gImg, -targetW / 2, 16 - h, targetW, h);
              }

              // Distinct Gym Specialization Architectural Attachments!
              if (owner && prop && prop.specialization) {
                const roofY = -88 - prop.level * 22;
                if (prop.specialization === 'dojo') {
                  // Red martial-arts banner poles on both flanks
                  for (const sx of [-74, 74]) {
                    ctx.strokeStyle = '#78350F';
                    ctx.lineWidth = 4;
                    ctx.beginPath();
                    ctx.moveTo(sx, 2);
                    ctx.lineTo(sx, -64);
                    ctx.stroke();
                    ctx.fillStyle = '#DC2626';
                    ctx.strokeStyle = '#FEF08A';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.roundRect(sx - 10, -60, 20, 34, 4);
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = '#FEF08A';
                    ctx.font = '900 12px "Noto Sans TC", sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText('武', sx, -43);
                  }
                } else if (prop.specialization === 'hotspring') {
                  // Rising warm onsen steam puffs + wooden spa crest
                  for (let si = 0; si < 3; si++) {
                    const phase = ((now * 0.0011 + si * 0.33) % 1);
                    const sy = roofY + 12 - phase * 48;
                    const sx = -26 + si * 26 + Math.sin(now * 0.004 + si) * 7;
                    ctx.fillStyle = `rgba(255, 255, 255, ${(1 - phase) * 0.72})`;
                    ctx.beginPath();
                    ctx.arc(sx, sy, 10 + phase * 10, 0, Math.PI * 2);
                    ctx.fill();
                  }
                } else if (prop.specialization === 'market') {
                  // Festive golden market bunting & awning stripes across entrance
                  ctx.strokeStyle = '#F59E0B';
                  ctx.lineWidth = 3;
                  ctx.beginPath();
                  ctx.moveTo(-72, -40);
                  ctx.quadraticCurveTo(0, -18, 72, -40);
                  ctx.stroke();
                  const flagCols = ['#FACC15', '#EF4444', '#38BDF8', '#4ADE80', '#FACC15'];
                  for (let fi = 0; fi < 5; fi++) {
                    const fx = -52 + fi * 26;
                    const fy = -33 + (fi === 2 ? 7 : fi === 1 || fi === 3 ? 4 : 0);
                    ctx.fillStyle = flagCols[fi];
                    ctx.beginPath();
                    ctx.moveTo(fx - 7, fy);
                    ctx.lineTo(fx + 7, fy);
                    ctx.lineTo(fx, fy + 13);
                    ctx.closePath();
                    ctx.fill();
                  }
                }
              }
            } else if (n.type === 'town') {
              // === CITY SMALL PLOT: Empty Fenced Plot -> Lv1 Cottage -> Lv2 Inn -> Lv3 Towering Dept! ===
              if (displayLv === 0) {
                // Clean Richman-4 empty buildable lawn plot + fence + price tag
                ctx.fillStyle = 'rgba(255, 250, 230, 0.88)';
                ctx.strokeStyle = '#B8894A';
                ctx.lineWidth = 3.5;
                ctx.beginPath();
                ctx.ellipse(0, 0, 56, 30, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                const fenceImg = imgs.fence;
                if (fenceImg && fenceImg.complete && fenceImg.naturalWidth > 0) {
                  ctx.drawImage(fenceImg, -42, -38, 84, 52);
                }
                // Price stake badge
                ctx.fillStyle = '#0284C7';
                ctx.strokeStyle = '#FFFFFF';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.roundRect(-38, -15, 76, 24, 12);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#FFFFFF';
                ctx.font = '900 13px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(`₽${n.basePrice}`, 0, -3);
              } else {
                const lvKey = `city_lv${displayLv}`;
                const cImg = imgs[lvKey];
                const targetW = displayLv === 3 ? 174 : displayLv === 2 ? 154 : 136;
                ctx.fillStyle = 'rgba(20, 40, 14, 0.24)';
                ctx.beginPath();
                ctx.ellipse(0, 4, targetW * 0.42, 20, 0, 0, Math.PI * 2);
                ctx.fill();
                if (cImg && cImg.complete && cImg.naturalWidth > 0) {
                  const h = targetW * (cImg.naturalHeight / cImg.naturalWidth);
                  ctx.drawImage(cImg, -targetW / 2, 14 - h, targetW, h);
                }
              }
            } else if (n.building) {
              // Fixed Functional Landmarks (Center, Mart, Lab, Safari, Trade, Shrine, League)
              const lImg = imgs[n.building];
              const targetW = n.type === 'league' || n.type === 'center' ? 176 : 152;
              ctx.fillStyle = 'rgba(20, 40, 14, 0.24)';
              ctx.beginPath();
              ctx.ellipse(0, 6, targetW * 0.42, 22, 0, 0, Math.PI * 2);
              ctx.fill();
              if (lImg && lImg.complete && lImg.naturalWidth > 0) {
                const h = targetW * (lImg.naturalHeight / lImg.naturalWidth);
                ctx.drawImage(lImg, -targetW / 2, 16 - h, targetW, h);
              }
            }

            // Owner Flag + Specialization / Level / Garrison Badge + Guarding Pokémon (Gyms only!)
            if (owner && prop) {
              const flagY = n.type === 'gym' ? -98 - prop.level * 22 : -78 - prop.level * 16;
              // Crisp Owner Color Flag Pole
              ctx.strokeStyle = '#5C3A21';
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.moveTo(58, 4);
              ctx.lineTo(58, flagY);
              ctx.stroke();

              const wave = Math.sin(now * 0.006 + n.id) * 4;
              ctx.fillStyle = owner.color;
              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(58, flagY);
              ctx.lineTo(98, flagY + 7 + wave);
              ctx.lineTo(90, flagY + 17 + wave * 0.6);
              ctx.lineTo(98, flagY + 27 + wave);
              ctx.lineTo(58, flagY + 30);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();

              // Compact Level Stars + Specialization / Garrison Badge right above roof
              const specIcon =
                prop.specialization === 'dojo'
                  ? '🏋️'
                  : prop.specialization === 'hotspring'
                    ? '♨️'
                    : prop.specialization === 'market'
                      ? '💰'
                      : '';
              const badge =
                n.type === 'gym'
                  ? `${specIcon}${'★'.repeat(prop.level)} ⚡${prop.shieldEnergy} 🐾${prop.defenderUids.length}/5`
                  : `${'★'.repeat(prop.level)} 城鎮`;
              ctx.font = '900 13px "Noto Sans TC", sans-serif';
              const bw = ctx.measureText(badge).width + 18;
              ctx.fillStyle = owner.color;
              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.roundRect(-bw / 2, flagY - 32, bw, 25, 12);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#FEF08A';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(badge, 0, flagY - 19);

              // Up to 3 Guarding Pokémon standing proudly around GYM plaza (Cities cannot garrison!)
              if (n.type === 'gym' && prop.defenderUids.length > 0) {
                const slots = [
                  { ox: -92, oy: -40 },
                  { ox: -54, oy: -28 },
                  { ox: 64, oy: -32 },
                ];
                prop.defenderUids.slice(0, 3).forEach((uid, gi) => {
                  const guard = owner.pokemon.find((m) => m.uid === uid);
                  if (!guard) return;
                  const pk = `p_${guard.speciesId}`;
                  if (!imgs[pk]) {
                    const im = new Image();
                    im.src = getPokemonArt(guard.speciesId);
                    imgs[pk] = im;
                  }
                  const pImg = imgs[pk];
                  if (pImg && pImg.complete && pImg.naturalWidth > 0) {
                    const bob = Math.sin(now * 0.005 + n.id + gi * 1.5) * 3.5;
                    const pos = slots[gi];
                    ctx.drawImage(pImg, pos.ox, pos.oy + bob, 48, 48);
                  }
                });
              }
            }

            // === CLASSIC RICHMAN-4 CONSTRUCTION CREW & SCAFFOLDING UPGRADE ANIMATION! ===
            if (isConstructing && burst) {
              const drawWorker = (
                wx: number,
                wy: number,
                facing: 1 | -1,
                hammerPhase: number,
                cheering = false,
              ) => {
                ctx.save();
                ctx.translate(wx, wy);
                ctx.scale(facing, 1);

                // Boots
                ctx.fillStyle = '#451A03';
                ctx.strokeStyle = '#0F172A';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.ellipse(-6, 14, 6, 4, 0, 0, Math.PI * 2);
                ctx.ellipse(6, 14, 6, 4, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                // Blue Overalls Torso + Yellow Vest Stripes
                ctx.fillStyle = '#2563EB';
                ctx.beginPath();
                ctx.roundRect(-12, -4, 24, 18, 7);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#FACC15';
                ctx.fillRect(-7, -2, 4, 12);
                ctx.fillRect(3, -2, 4, 12);

                // Anime Head & Smile
                ctx.fillStyle = '#FDE68A';
                ctx.beginPath();
                ctx.arc(0, -14, 12, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#0F172A';
                ctx.beginPath();
                ctx.arc(4, -14, 2, 0, Math.PI * 2);
                ctx.arc(-2, -14, 2, 0, Math.PI * 2);
                ctx.fill();
                ctx.beginPath();
                ctx.arc(2, -10, 4, 0.1, Math.PI - 0.1);
                ctx.stroke();

                // Yellow Safety Hard-Hat
                ctx.fillStyle = '#FACC15';
                ctx.beginPath();
                ctx.arc(0, -18, 13, Math.PI, 0);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#F59E0B';
                ctx.beginPath();
                ctx.roundRect(-15, -20, 30, 4.5, 2);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#FFFFFF';
                ctx.fillRect(-3, -27, 6, 5);

                // Swinging Hammer Arm
                ctx.save();
                ctx.translate(10, -2);
                const swing = cheering
                  ? -1.35 + Math.sin(hammerPhase * 1.4) * 0.25
                  : -0.9 + Math.sin(hammerPhase) * 1.15;
                ctx.rotate(swing);
                ctx.strokeStyle = '#92400E';
                ctx.lineWidth = 4.5;
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(18, -12);
                ctx.stroke();
                ctx.fillStyle = '#CBD5E1';
                ctx.strokeStyle = '#0F172A';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.roundRect(14, -21, 13, 10, 3);
                ctx.fill();
                ctx.stroke();
                ctx.restore();

                ctx.restore();
              };

              if (isHammerPhase) {
                const hp = burstAge / 1.15;
                // 1. Timber/Steel Scaffolding Box + Cross Braces
                ctx.save();
                ctx.strokeStyle = '#92400E';
                ctx.lineWidth = 6;
                ctx.strokeRect(-76, -108, 152, 114);
                ctx.strokeStyle = '#F59E0B';
                ctx.lineWidth = 3.5;
                ctx.beginPath();
                ctx.moveTo(-76, -54);
                ctx.lineTo(76, -54);
                ctx.moveTo(-76, -108);
                ctx.lineTo(76, 6);
                ctx.moveTo(76, -108);
                ctx.lineTo(-76, 6);
                ctx.stroke();

                // Yellow-Black Caution Barrier at Front
                ctx.fillStyle = '#FACC15';
                ctx.strokeStyle = '#0F172A';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.roundRect(-72, -12, 144, 18, 4);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#0F172A';
                for (let sx = -64; sx < 64; sx += 24) {
                  ctx.beginPath();
                  ctx.moveTo(sx, -12);
                  ctx.lineTo(sx + 10, -12);
                  ctx.lineTo(sx + 2, 6);
                  ctx.lineTo(sx - 8, 6);
                  ctx.closePath();
                  ctx.fill();
                }
                ctx.restore();

                // 2. Billowing Cartoon White Construction Dust Clouds
                for (let di = 0; di < 8; di++) {
                  const ang = (di / 8) * Math.PI * 2 + hp * 3.8;
                  const r = 34 + Math.sin(hp * 12 + di) * 14 + hp * 22;
                  const cx = Math.cos(ang) * r;
                  const cy = -44 + Math.sin(ang) * r * 0.55;
                  ctx.fillStyle = 'rgba(255, 253, 245, 0.88)';
                  ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
                  ctx.lineWidth = 2;
                  ctx.beginPath();
                  ctx.arc(cx, cy, 18 + (di % 3) * 6, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.stroke();
                }

                // 3. THREE Lively Chibi Workers Hammering Around the Plot!
                const tWave = now * 0.028;
                drawWorker(-66, -18 - Math.abs(Math.sin(tWave)) * 10, 1, tWave);
                drawWorker(66, -18 - Math.abs(Math.sin(tWave + 1.4)) * 10, -1, tWave + 1.4);
                drawWorker(0, -108 - Math.abs(Math.sin(tWave + 2.6)) * 12, 1, tWave + 2.6);

                // 4. Flying Golden Hammer Sparks
                for (let si = 0; si < 5; si++) {
                  const sa = (si / 5) * Math.PI * 2 + hp * 5;
                  const sd = 25 + ((hp * 120 + si * 23) % 55);
                  ctx.fillStyle = si % 2 === 0 ? '#FEF08A' : '#FB923C';
                  ctx.beginPath();
                  ctx.arc(Math.cos(sa) * sd, -55 + Math.sin(sa) * sd * 0.6, 5, 0, Math.PI * 2);
                  ctx.fill();
                }
              } else {
                // === PHASE 2 (1.15s–2.20s): GRAND UNVEILING! SHOCKWAVE + CHEERING WORKERS + LV UP BANNER! ===
                const up = Math.min(1, (burstAge - 1.15) / 1.05);
                const fade = Math.max(0, 1 - up);

                ctx.strokeStyle = `rgba(253, 224, 71, ${fade})`;
                ctx.lineWidth = 8 * fade;
                ctx.beginPath();
                ctx.arc(0, -54, 30 + up * 135, 0, Math.PI * 2);
                ctx.stroke();

                const burstCols = ['#FACC15', '#EF4444', '#38BDF8', '#4ADE80', '#F472B6'];
                for (let ci = 0; ci < 12; ci++) {
                  const ang = (ci / 12) * Math.PI * 2;
                  const dist = 35 + up * 105;
                  ctx.fillStyle = burstCols[ci % burstCols.length];
                  ctx.globalAlpha = fade;
                  ctx.beginPath();
                  ctx.arc(Math.cos(ang) * dist, -64 + Math.sin(ang) * dist * 0.7 - up * 25, 6.5, 0, Math.PI * 2);
                  ctx.fill();
                }
                ctx.globalAlpha = 1;

                if (up < 0.85) {
                  const jump = Math.abs(Math.sin(up * Math.PI * 3)) * 22;
                  ctx.globalAlpha = Math.min(1, (0.85 - up) * 4);
                  drawWorker(-74, -8 - jump, 1, now * 0.025, true);
                  drawWorker(74, -8 - jump, -1, now * 0.025 + 1, true);
                  ctx.globalAlpha = 1;
                }

                const bannerY = -126 - up * 38;
                const bannerTxt = burst.fromLv === 0 ? '★ 建城完成！ ★' : `★ Lv.${burst.toLv} UP!! ★`;
                ctx.save();
                ctx.globalAlpha = Math.min(1, fade * 1.6);
                ctx.fillStyle = '#FACC15';
                ctx.strokeStyle = '#0F172A';
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.roundRect(-78, bannerY - 18, 156, 36, 18);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#0F172A';
                ctx.font = '900 18px "Noto Sans TC", sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(bannerTxt, 0, bannerY + 1);
                ctx.restore();
              }
            }

            // Crisp Larger Nameplate below building/plot
            const lbl = n.name;
            ctx.font = '900 14px "Noto Sans TC", sans-serif';
            const lw = ctx.measureText(lbl).width + 18;
            ctx.fillStyle = owner ? owner.color : isKanto ? 'rgba(250,246,238,0.92)' : 'rgba(69, 39, 18, 0.9)';
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.roundRect(-lw / 2, 14, lw, 24, 10);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#FFFFFF';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(lbl, 0, 26);

            ctx.restore();
          },
        });
      }

      // 5. Full-Body Chibi Trainers + Following Partner Pokémon walking along tiles!
      st.players.forEach((pl, idx) => {
        if (pl.bankrupt) return;
        const node = NODE_BY_ID[pl.nodeId] || NODE_BY_ID[0];
        let tx = node.x;
        let ty = node.y;
        let hop = 0;
        let tilt = 0;

        if (mov && mov.playerId === pl.id) {
          const a = NODE_BY_ID[mov.fromNodeId];
          const b = NODE_BY_ID[mov.toNodeId];
          if (a && b) {
            tx = a.x + (b.x - a.x) * mov.progress;
            ty = a.y + (b.y - a.y) * mov.progress;
            hop = Math.sin(mov.progress * Math.PI) * 26;
            tilt = Math.sin(mov.progress * Math.PI * 2) * 0.08;
            if (b.x > a.x + 2) facingRef.current[pl.id] = 1;
            else if (b.x < a.x - 2) facingRef.current[pl.id] = -1;
          }
        } else {
          const same = st.players.filter((o) => !o.bankrupt && o.nodeId === pl.nodeId);
          if (same.length > 1) {
            const slot = same.findIndex((o) => o.id === pl.id);
            const sx = [-28, -10, 10, 28];
            const sy = [6, -6, 6, -6];
            tx += sx[slot % 4];
            ty += sy[slot % 4];
          }
        }

        const facing = facingRef.current[pl.id] || 1;
        const isTurn = idx === st.turnIndex;
        const idleBob = isTurn ? Math.abs(Math.sin(now * 0.006)) * 5 : 0;

        drawList.push({
          y: ty + 38,
          draw: () => {
            // Active turn glowing ring under feet
            if (isTurn) {
              ctx.strokeStyle = '#FEF08A';
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.ellipse(tx, ty + 6, 30, 12, 0, 0, Math.PI * 2);
              ctx.stroke();
            }

            // Foot contact shadow (scaled up ~1.45×!)
            ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
            ctx.beginPath();
            ctx.ellipse(tx - (isKanto?14:0), ty + 6, isKanto?42:26, isKanto?13:11, 0, 0, Math.PI * 2);
            ctx.fill();

            // Accompanying Partner Pokémon trotting beside trainer (~1.4× larger!)
            const partner = pl.pokemon.find((m) => m.assignedNodeId === undefined) || pl.pokemon[0];
            if (partner) {
              const pk = `p_${partner.speciesId}`;
              if (!imgs[pk]) {
                const im = new Image();
                im.src = getPokemonArt(partner.speciesId);
                imgs[pk] = im;
              }
              const pImg = imgs[pk];
              if (pImg && pImg.complete && pImg.naturalWidth > 0) {
                const pBob = Math.abs(Math.sin(now * 0.007 + idx)) * 6;
                ctx.save();
                ctx.translate(tx - facing * (isKanto?36:42), ty - (isKanto?20:26) - hop * 0.65 - pBob);
                ctx.scale(facing, 1);
                const ps = isKanto ? 50 : 62; ctx.drawImage(pImg, -ps/2, -ps/2, ps, ps);
                ctx.restore();
              }
            }

            // Full-Body Chibi Trainer Sprite (~1.45× larger for crisp visibility!)
            const cImg = imgs[`chibi_${pl.trainerId}`];
            if (cImg && cImg.complete && cImg.naturalWidth > 0) {
              const h = isKanto ? 94 : 108;
              const w = h * (cImg.naturalWidth / cImg.naturalHeight);
              ctx.save();
              ctx.translate(tx, ty + 6 - hop - idleBob);
              ctx.rotate(tilt);
              ctx.scale(facing, 1);
              ctx.drawImage(cImg, -w / 2, -h, w, h);
              ctx.restore();
            }

            // Remaining steps bubble while moving
            if (isTurn && st.stepsRemaining > 0) {
              ctx.fillStyle = '#EF4444';
              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = 3.5;
              ctx.beginPath();
              ctx.arc(tx, ty - 118 - hop, 19, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#FFFFFF';
              ctx.font = '900 18px sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(String(st.stepsRemaining), tx, ty - 117 - hop);
            }
          },
        });
      });

      drawList.sort((a, b) => a.y - b.y);
      for (const item of drawList) item.draw();

      ctx.restore();

      // 6. Crisp Circular Radar Minimap (matching our approved Switch HUD!)
      const mini = miniRef.current;
      if (mini) {
        const mctx = mini.getContext('2d')!;
        const mw = mini.width;
        const mh = mini.height;
        mctx.clearRect(0, 0, mw, mh);
        if (bg && bg.complete && bg.naturalWidth > 0) {
          mctx.drawImage(bg, 0, 0, mw, mh);
        } else {
          mctx.fillStyle = '#38BDF8';
          mctx.fillRect(0, 0, mw, mh);
        }
        const sx = mw / BOARD_W;
        const sy = mh / BOARD_H;
        mctx.strokeStyle = 'rgba(255, 245, 200, 0.85)';
        mctx.lineWidth = 2.2;
        for (const n of KANTO_NODES) {
          for (const nxt of n.next) {
            const t = NODE_BY_ID[nxt];
            if (!t) continue;
            mctx.beginPath();
            mctx.moveTo(n.x * sx, n.y * sy);
            mctx.lineTo(t.x * sx, t.y * sy);
            mctx.stroke();
          }
        }
        for (const n of KANTO_NODES) {
          const prop = st.properties[n.id];
          const own = prop?.ownerId ? st.players.find((p) => p.id === prop.ownerId) : null;
          if (own) {
            mctx.fillStyle = own.color;
            mctx.beginPath();
            mctx.arc(n.x * sx, n.y * sy, 3.2, 0, Math.PI * 2);
            mctx.fill();
          }
        }
        for (const pl of st.players) {
          if (pl.bankrupt) continue;
          const n = NODE_BY_ID[pl.nodeId];
          if (!n) continue;
          mctx.fillStyle = pl.color;
          mctx.strokeStyle = '#FFFFFF';
          mctx.lineWidth = 1.6;
          mctx.beginPath();
          mctx.arc(n.x * sx, n.y * sy, 4.4, 0, Math.PI * 2);
          mctx.fill();
          mctx.stroke();
        }
      }
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = {
      dragging: true,
      sx: e.clientX,
      sy: e.clientY,
      cx: camRef.current.targetX,
      cy: camRef.current.targetY,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.sx;
    const dy = e.clientY - dragRef.current.sy;
    if (Math.hypot(dx, dy) > 6) dragRef.current.moved = true;
    camRef.current.targetX = dragRef.current.cx - dx / camRef.current.zoom;
    camRef.current.targetY = dragRef.current.cy - dy / camRef.current.zoom;
    camRef.current.manualUntil = Date.now() + 5000;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const moved = dragRef.current.moved;
    dragRef.current.dragging = false;
    if (moved || !canvasRef.current) return;
    if (stateRef.current.modal?.type !== 'fork') return;

    const rect = canvasRef.current.getBoundingClientRect();
    const cam = camRef.current;
    const wx = (e.clientX - rect.left - rect.width / 2) / cam.zoom + cam.x;
    const wy = (e.clientY - rect.top - rect.height / 2) / cam.zoom + cam.y;

    for (const optId of stateRef.current.modal.options) {
      const n = NODE_BY_ID[optId];
      if (n && Math.hypot(wx - n.x, wy - n.y) < 55) {
        onChooseFork?.(optId);
        return;
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const next = Math.max(0.3, Math.min(1.35, camRef.current.targetZoom - e.deltaY * 0.0007));
    camRef.current.targetZoom = next;
    camRef.current.manualUntil = Date.now() + 6000;
    setOverview(next < 0.56);
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current || !onInspectProperty) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const cam = camRef.current;
    const wx = (e.clientX - rect.left - rect.width / 2) / cam.zoom + cam.x;
    const wy = (e.clientY - rect.top - rect.height / 2) / cam.zoom + cam.y;

    for (const n of KANTO_NODES) {
      if (n.type !== 'gym' && n.type !== 'town') continue;
      const hitPlot = n.plotPos && Math.hypot(wx - n.plotPos.x, wy - (n.plotPos.y - 25)) < 88;
      const hitTile = Math.hypot(wx - n.x, wy - n.y) < 42;
      if (hitPlot || hitTile) {
        onInspectProperty(n.id);
        return;
      }
    }
  };

  return (
    <div className="relative h-full w-full overflow-hidden">
      <canvas
        ref={canvasRef}
        className="block h-full w-full cursor-grab active:cursor-grabbing touch-none"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => (dragRef.current.dragging = false)}
        onDoubleClick={handleDoubleClick}
        onWheel={handleWheel}
      />

      {/* Circular Radar Minimap & Full-Island Overview Toggle (sits cleanly above enlarged manga bottom bar!) */}
      <div className="minimap-wrap pointer-events-auto fixed bottom-[126px] right-4 z-20">
        <button
          onClick={() => {
            setOverview((o) => !o);
            camRef.current.manualUntil = 0;
          }}
          className="relative overflow-hidden rounded-full border-4 border-slate-950 bg-sky-400 shadow-[4px_4px_0_#0f172a] transition hover:scale-105 cursor-pointer"
          title={overview ? '回到角色' : '全島鳥瞰'}
        >
          <canvas ref={miniRef} width={96} height={96} className="minimap-canvas block" />
          <span className="absolute bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-slate-900/85 px-2.5 py-0.5 text-[10px] font-black text-white whitespace-nowrap">
            {overview ? '跟隨' : '全島'}
          </span>
        </button>
      </div>
    </div>
  );
};
