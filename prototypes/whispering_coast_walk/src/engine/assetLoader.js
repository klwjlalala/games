import { ASSET_MANIFEST } from '../config/assets.js';
import { SPRITES_DATA } from '../config/spritesData.js';
import { dom, showToast, state } from '../state.js';
import { updateSceneRect } from './nav.js';

function makeCanvas(w, h, drawFn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  drawFn(c.getContext('2d'), w, h);
  return c;
}

function makeSimpleFallbackBg(isTown) {
  return makeCanvas(1280, 720, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h * 0.56);
    sky.addColorStop(0, '#3a8fd6');
    sky.addColorStop(1, '#c9eaf9');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h * 0.58);
    g.fillStyle = '#3aa8c9';
    g.fillRect(w * 0.52, h * 0.4, w * 0.48, h * 0.2);
    g.fillStyle = isTown ? '#d6c198' : '#7eb74f';
    g.fillRect(0, h * 0.52, w, h * 0.48);
  });
}

function drawGreyboxBuilding(g, x, y, w, h, roof, wall, label) {
  g.fillStyle = 'rgba(28, 42, 34, 0.20)';
  g.beginPath();
  g.ellipse(x + w * 0.52, y + h * 0.96, w * 0.62, h * 0.12, 0, 0, Math.PI * 2);
  g.fill();

  g.fillStyle = wall;
  g.fillRect(x, y + h * 0.30, w, h * 0.66);
  g.fillStyle = 'rgba(255,255,255,0.20)';
  g.fillRect(x + w * 0.08, y + h * 0.36, w * 0.08, h * 0.54);

  g.fillStyle = roof;
  g.beginPath();
  g.moveTo(x - w * 0.08, y + h * 0.34);
  g.lineTo(x + w * 0.5, y);
  g.lineTo(x + w * 1.08, y + h * 0.34);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(74, 48, 35, 0.55)';
  g.lineWidth = 5;
  g.stroke();

  g.fillStyle = '#594638';
  g.fillRect(x + w * 0.42, y + h * 0.62, w * 0.18, h * 0.34);
  g.fillStyle = '#bfe4e9';
  g.fillRect(x + w * 0.13, y + h * 0.48, w * 0.18, h * 0.16);
  g.fillRect(x + w * 0.69, y + h * 0.48, w * 0.18, h * 0.16);
  g.strokeStyle = 'rgba(75, 55, 42, 0.65)';
  g.lineWidth = 3;
  g.strokeRect(x + w * 0.13, y + h * 0.48, w * 0.18, h * 0.16);
  g.strokeRect(x + w * 0.69, y + h * 0.48, w * 0.18, h * 0.16);

  g.fillStyle = 'rgba(35, 45, 40, 0.76)';
  g.font = 'bold 19px sans-serif';
  g.textAlign = 'center';
  g.fillText(label, x + w * 0.5, y + h * 1.12);
}

function drawGreyboxRoad(g, points, width, fill = '#c8b28a') {
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(92, 72, 51, 0.30)';
  g.lineWidth = width + 18;
  g.beginPath();
  points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  g.stroke();
  g.strokeStyle = fill;
  g.lineWidth = width;
  g.beginPath();
  points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  g.stroke();
  g.strokeStyle = 'rgba(255, 244, 211, 0.30)';
  g.lineWidth = Math.max(3, width * 0.08);
  g.stroke();
}

function makeGreyboxBackground(kind) {
  return makeCanvas(1280, 720, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h * 0.72);
    sky.addColorStop(0, '#77b8d6');
    sky.addColorStop(1, '#d9e8c8');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);

    g.fillStyle = 'rgba(255,255,255,0.52)';
    for (const [x, y, rx, ry] of [[180, 105, 75, 22], [560, 82, 92, 25], [1040, 130, 80, 20]]) {
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
    }

    if (kind === 'inn_street') {
      g.fillStyle = '#9bbf8a';
      g.beginPath(); g.moveTo(0, 365); g.quadraticCurveTo(260, 280, 480, 360); g.quadraticCurveTo(840, 250, 1280, 360); g.lineTo(1280, 720); g.lineTo(0, 720); g.closePath(); g.fill();
      g.fillStyle = '#83ad78';
      g.fillRect(0, 445, w, 275);
      drawGreyboxRoad(g, [[640, 720], [625, 610], [640, 510], [620, 435]], 145);
      drawGreyboxRoad(g, [[620, 545], [410, 500], [260, 455]], 76, '#d4bf98');
      drawGreyboxRoad(g, [[268, 420], [268, 455], [268, 482]], 42, '#c6ad83');
      drawGreyboxRoad(g, [[645, 540], [845, 490], [1040, 455]], 76, '#d4bf98');
      drawGreyboxBuilding(g, 115, 190, 300, 240, '#a95745', '#e5c99a', '海风旅馆');
      drawGreyboxBuilding(g, 475, 250, 220, 175, '#9c6548', '#d8c39d', '锚与风酒馆');
      drawGreyboxBuilding(g, 825, 195, 285, 225, '#657b78', '#c5b18d', '铁匠铺');
      drawGreyboxBuilding(g, 1010, 355, 190, 145, '#8b6448', '#d5bd91', '木工坊');
      g.fillStyle = '#668b55';
      for (let i = 0; i < 9; i++) {
        const x = 55 + i * 145;
        g.beginPath(); g.arc(x, 610 + (i % 2) * 18, 22 + (i % 3) * 5, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = 'rgba(255,244,210,0.72)';
      g.fillRect(0, 675, w, 45);
    } else if (kind === 'old_pier') {
      const sea = g.createLinearGradient(0, 250, 0, 560);
      sea.addColorStop(0, '#4b9bb8');
      sea.addColorStop(1, '#1f6c88');
      g.fillStyle = sea;
      g.fillRect(0, 245, w, 330);
      g.strokeStyle = 'rgba(204,239,238,0.28)';
      g.lineWidth = 3;
      for (let i = 0; i < 13; i++) {
        const y = 285 + i * 20;
        g.beginPath(); g.moveTo(40 + (i % 3) * 60, y); g.quadraticCurveTo(420, y - 12, 790 + (i % 4) * 40, y); g.stroke();
      }
      g.fillStyle = '#87ad72';
      g.beginPath(); g.moveTo(0, 470); g.quadraticCurveTo(240, 405, 440, 485); g.quadraticCurveTo(760, 545, 1280, 455); g.lineTo(1280, 720); g.lineTo(0, 720); g.closePath(); g.fill();
      drawGreyboxRoad(g, [[250, 720], [340, 620], [490, 550], [650, 500], [870, 455], [1120, 445]], 90, '#b68c61');
      drawGreyboxRoad(g, [[675, 500], [760, 405], [910, 385]], 62, '#bd9569');
      g.fillStyle = '#8a6948';
      for (let i = 0; i < 12; i++) {
        const x = 660 + i * 40;
        g.fillRect(x, 438 + (i % 2) * 5, 13, 120);
      }
      drawGreyboxBuilding(g, 45, 285, 170, 150, '#b65f4e', '#e0c69c', '渔夫小屋');
      drawGreyboxBuilding(g, 245, 300, 210, 170, '#a95745', '#e5c99a', '旧港鱼市');
      drawGreyboxBuilding(g, 540, 280, 225, 180, '#6e7775', '#c9b995', '港口仓库');
      drawGreyboxBuilding(g, 1050, 165, 105, 250, '#f0eee1', '#e8dfc5', '灯塔');
      g.fillStyle = '#f4e5c2';
      g.fillRect(0, 690, w, 30);
    } else if (kind === 'windmill_hill') {
      g.fillStyle = '#80ad70';
      g.beginPath(); g.moveTo(0, 460); g.quadraticCurveTo(250, 300, 520, 400); g.quadraticCurveTo(850, 250, 1280, 390); g.lineTo(1280, 720); g.lineTo(0, 720); g.closePath(); g.fill();
      g.fillStyle = '#6f9d60';
      g.beginPath(); g.moveTo(0, 540); g.quadraticCurveTo(350, 400, 660, 510); g.quadraticCurveTo(970, 390, 1280, 520); g.lineTo(1280, 720); g.lineTo(0, 720); g.closePath(); g.fill();
      drawGreyboxRoad(g, [[640, 720], [620, 625], [560, 550], [510, 470], [520, 410]], 105, '#c6ae7e');
      drawGreyboxRoad(g, [[600, 590], [410, 545], [250, 520]], 62, '#d1ba8a');
      drawGreyboxRoad(g, [[635, 600], [830, 555], [1030, 520]], 62, '#d1ba8a');

      g.fillStyle = '#d3b65f';
      g.beginPath(); g.moveTo(335, 480); g.lineTo(520, 430); g.lineTo(555, 575); g.lineTo(360, 610); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(119,91,43,0.42)';
      for (let i = 0; i < 12; i++) {
        g.beginPath(); g.moveTo(350 + i * 15, 495 + i * 6); g.lineTo(380 + i * 14, 600 - i * 2); g.stroke();
      }

      drawGreyboxBuilding(g, 110, 315, 220, 155, '#a5b7a0', '#d7e0c6', '草药温室');
      drawGreyboxBuilding(g, 865, 360, 205, 155, '#9c6548', '#d8c39d', '高地农舍');
      g.fillStyle = '#d8c6a0';
      g.fillRect(700, 330, 85, 205);
      g.fillStyle = '#8e6345';
      g.beginPath(); g.moveTo(675, 340); g.lineTo(742, 275); g.lineTo(810, 340); g.closePath(); g.fill();
      g.fillStyle = '#78583e';
      g.fillRect(730, 455, 30, 80);
      const hubX = 742, hubY = 315;
      g.strokeStyle = '#f0e5c6'; g.lineWidth = 17; g.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + 0.2;
        g.beginPath(); g.moveTo(hubX, hubY); g.lineTo(hubX + Math.cos(a) * 170, hubY + Math.sin(a) * 170); g.stroke();
      }
      g.fillStyle = '#7d6045';
      g.beginPath(); g.arc(hubX, hubY, 18, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#dce8be';
      for (let i = 0; i < 8; i++) {
        const x = 90 + i * 150;
        g.beginPath(); g.ellipse(x, 630 + (i % 2) * 16, 32, 15, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#f3eee0';
        g.beginPath(); g.arc(x + 12, 620 + (i % 2) * 16, 11, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#dce8be';
      }
    }
  });
}

function makeInnInteriorBackground() {
  return makeCanvas(1280, 720, (g, w, h) => {
    const wall = g.createLinearGradient(0, 0, 0, 390);
    wall.addColorStop(0, '#72513b');
    wall.addColorStop(0.62, '#b88a60');
    wall.addColorStop(1, '#8c6348');
    g.fillStyle = wall;
    g.fillRect(0, 0, w, h);

    g.fillStyle = '#d6b58a';
    g.beginPath();
    g.moveTo(78, 260); g.lineTo(1202, 260); g.lineTo(1280, 720); g.lineTo(0, 720);
    g.closePath(); g.fill();

    const floor = g.createLinearGradient(0, 280, 0, 720);
    floor.addColorStop(0, '#9a6c48');
    floor.addColorStop(1, '#513b2d');
    g.fillStyle = floor;
    g.fillRect(0, 292, w, h - 292);

    g.strokeStyle = 'rgba(55, 34, 25, 0.32)';
    g.lineWidth = 3;
    for (let y = 320; y < 720; y += 42) {
      const spread = (y - 290) * 0.44;
      g.beginPath(); g.moveTo(640 - spread, y); g.lineTo(640 + spread, y); g.stroke();
    }
    for (let x = 120; x <= 1160; x += 105) {
      g.beginPath(); g.moveTo(640 + (x - 640) * 0.12, 292); g.lineTo(x, 720); g.stroke();
    }

    g.fillStyle = '#503727';
    g.fillRect(0, 254, w, 22);
    g.fillStyle = '#d5ad78';
    g.fillRect(0, 276, w, 12);
    g.fillStyle = 'rgba(255,230,184,0.12)';
    g.fillRect(0, 290, w, 16);

    g.fillStyle = '#4b3327';
    g.fillRect(70, 80, 1140, 18);
    g.fillRect(70, 80, 18, 210);
    g.fillRect(1192, 80, 18, 210);
    g.fillStyle = 'rgba(255,236,197,0.12)';
    g.fillRect(88, 100, 1104, 5);

    const windowFrame = (x, y, width, height) => {
      g.fillStyle = '#4d3428';
      g.fillRect(x - 10, y - 10, width + 20, height + 20);
      const glass = g.createLinearGradient(x, y, x + width, y + height);
      glass.addColorStop(0, '#b8d9d5');
      glass.addColorStop(1, '#5f99a2');
      g.fillStyle = glass;
      g.fillRect(x, y, width, height);
      g.strokeStyle = '#68452f';
      g.lineWidth = 9;
      g.strokeRect(x, y, width, height);
      g.lineWidth = 5;
      g.beginPath(); g.moveTo(x + width * 0.5, y); g.lineTo(x + width * 0.5, y + height); g.stroke();
      g.beginPath(); g.moveTo(x, y + height * 0.5); g.lineTo(x + width, y + height * 0.5); g.stroke();
      g.fillStyle = 'rgba(255,242,205,0.25)';
      g.fillRect(x + 10, y + 10, width * 0.18, height - 20);
    };
    windowFrame(145, 125, 190, 118);
    windowFrame(945, 125, 190, 118);

    g.fillStyle = '#4c3325';
    g.fillRect(515, 112, 250, 112);
    g.fillStyle = '#d7bd8e';
    g.fillRect(528, 125, 224, 86);
    g.fillStyle = '#6d4a34';
    g.font = 'bold 34px serif';
    g.textAlign = 'center';
    g.fillText('海风旅馆', 640, 166);
    g.font = '15px sans-serif';
    g.fillStyle = '#8a6445';
    g.fillText('SEABREEZE INN · EST. 1846', 640, 192);

    g.fillStyle = '#4b3023';
    g.fillRect(440, 226, 400, 16);
    g.fillStyle = '#b27b4c';
    g.fillRect(454, 242, 372, 8);
    g.fillStyle = '#6e4b35';
    g.fillRect(472, 170, 336, 52);
    g.fillStyle = '#e5d1a9';
    g.font = '20px serif';
    g.fillText('旅人留言簿', 640, 203);
    g.fillStyle = '#c9a36c';
    g.fillRect(610, 211, 60, 9);

    const lamp = (x, y) => {
      g.fillStyle = '#4a3024';
      g.fillRect(x - 4, y - 35, 8, 42);
      g.fillStyle = '#e6bd76';
      g.beginPath(); g.moveTo(x - 28, y - 28); g.lineTo(x + 28, y - 28); g.lineTo(x + 18, y + 8); g.lineTo(x - 18, y + 8); g.closePath(); g.fill();
      const glow = g.createRadialGradient(x, y - 10, 4, x, y - 10, 92);
      glow.addColorStop(0, 'rgba(255,218,150,0.34)');
      glow.addColorStop(1, 'rgba(255,190,110,0)');
      g.fillStyle = glow;
      g.beginPath(); g.arc(x, y - 10, 92, 0, Math.PI * 2); g.fill();
    };
    lamp(390, 285);
    lamp(890, 285);

    g.fillStyle = '#65412d';
    g.fillRect(130, 380, 300, 105);
    g.fillStyle = '#b98a58';
    g.beginPath();
    g.moveTo(112, 380); g.lineTo(445, 380); g.lineTo(423, 407); g.lineTo(132, 407); g.closePath(); g.fill();
    g.fillStyle = '#d2ad78';
    g.fillRect(144, 411, 270, 10);
    g.fillStyle = '#4c3023';
    g.fillRect(156, 423, 18, 63);
    g.fillRect(386, 423, 18, 63);
    g.fillStyle = '#ead5a8';
    g.font = 'bold 18px serif';
    g.fillText('CHECK IN', 278, 372);
    g.fillStyle = '#6d4b35';
    g.fillRect(235, 348, 90, 25);
    g.fillStyle = '#e5d3ad';
    g.font = '13px sans-serif';
    g.fillText('登记 · 问询', 280, 366);
    g.fillStyle = '#d8c39b';
    g.fillRect(270, 351, 5, 18);

    g.fillStyle = '#6b4934';
    g.fillRect(820, 338, 320, 155);
    g.fillStyle = '#d9c29a';
    g.fillRect(840, 354, 280, 126);
    g.fillStyle = '#f0e3c6';
    g.fillRect(858, 370, 245, 94);
    g.fillStyle = '#9e6b4e';
    g.fillRect(840, 354, 280, 22);
    g.fillStyle = '#b88d68';
    g.fillRect(860, 388, 240, 64);
    g.fillStyle = '#e7d8b8';
    g.fillRect(872, 380, 84, 58);
    g.fillStyle = '#8c6144';
    g.fillRect(820, 478, 320, 18);
    g.fillStyle = '#5a3d2b';
    g.fillRect(846, 494, 18, 22);
    g.fillRect(1094, 494, 18, 22);
    g.fillStyle = '#f1e1c1';
    g.font = 'bold 17px serif';
    g.fillText('客房', 980, 329);

    g.fillStyle = 'rgba(245,220,176,0.22)';
    g.beginPath(); g.ellipse(640, 570, 250, 82, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(238,208,159,0.34)';
    g.lineWidth = 4;
    g.beginPath(); g.ellipse(640, 570, 220, 66, 0, 0, Math.PI * 2); g.stroke();

    g.fillStyle = '#40291e';
    g.fillRect(535, 594, 210, 126);
    g.fillStyle = '#986744';
    g.fillRect(548, 610, 184, 110);
    g.fillStyle = '#d7b17a';
    g.fillRect(570, 610, 140, 8);
    g.fillStyle = '#f3d9a6';
    g.font = '16px sans-serif';
    g.fillText('出口 · EXIT', 640, 674);
    g.fillStyle = 'rgba(255,214,142,0.28)';
    g.beginPath(); g.ellipse(640, 650, 120, 34, 0, 0, Math.PI * 2); g.fill();

    g.fillStyle = 'rgba(48,31,22,0.20)';
    g.fillRect(0, 0, w, 18);
    g.fillStyle = 'rgba(255,234,192,0.10)';
    g.fillRect(0, 18, w, 5);
  });
}

function makeBlacksmithInteriorBackground() {
  return makeCanvas(1280, 720, (g, w, h) => {
    const wall = g.createLinearGradient(0, 0, 0, 390);
    wall.addColorStop(0, '#303943');
    wall.addColorStop(0.62, '#59616a');
    wall.addColorStop(1, '#3b4148');
    g.fillStyle = wall;
    g.fillRect(0, 0, w, h);

    g.fillStyle = '#756451';
    g.beginPath();
    g.moveTo(70, 270); g.lineTo(1210, 270); g.lineTo(1280, 720); g.lineTo(0, 720);
    g.closePath(); g.fill();
    const floor = g.createLinearGradient(0, 300, 0, 720);
    floor.addColorStop(0, '#6c6256');
    floor.addColorStop(1, '#393a3a');
    g.fillStyle = floor;
    g.fillRect(0, 300, w, h - 300);

    g.strokeStyle = 'rgba(25,29,32,0.42)';
    g.lineWidth = 3;
    for (let y = 330; y < 720; y += 48) {
      const spread = (y - 300) * 0.42;
      g.beginPath(); g.moveTo(640 - spread, y); g.lineTo(640 + spread, y); g.stroke();
    }
    for (let x = 110; x <= 1170; x += 120) {
      g.beginPath(); g.moveTo(640 + (x - 640) * 0.12, 300); g.lineTo(x, 720); g.stroke();
    }

    g.fillStyle = '#252c32';
    g.fillRect(0, 0, w, 24);
    g.fillRect(65, 70, 1150, 18);
    g.fillRect(65, 70, 18, 220);
    g.fillRect(1197, 70, 18, 220);

    g.fillStyle = '#343a40';
    g.fillRect(125, 105, 240, 150);
    g.fillStyle = '#8a8173';
    g.fillRect(145, 122, 200, 116);
    g.fillStyle = '#d5c4a4';
    g.font = 'bold 30px serif';
    g.textAlign = 'center';
    g.fillText('铁匠铺', 245, 170);
    g.font = '15px sans-serif';
    g.fillStyle = '#4c4841';
    g.fillText('FORGE & REPAIR', 245, 203);

    // Stone forge and firebox.
    g.fillStyle = '#393d40';
    g.fillRect(90, 330, 310, 230);
    g.fillStyle = '#74716a';
    g.fillRect(112, 352, 266, 190);
    g.fillStyle = '#282d31';
    g.beginPath();
    g.moveTo(150, 520); g.lineTo(150, 420); g.quadraticCurveTo(245, 325, 340, 420); g.lineTo(340, 520); g.closePath(); g.fill();
    const fire = g.createRadialGradient(245, 465, 8, 245, 465, 110);
    fire.addColorStop(0, '#fff0a6');
    fire.addColorStop(0.28, '#ff9b3d');
    fire.addColorStop(0.7, '#b83e22');
    fire.addColorStop(1, 'rgba(80,28,20,0)');
    g.fillStyle = fire;
    g.beginPath(); g.arc(245, 465, 110, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#292b2d';
    g.fillRect(130, 526, 230, 26);

    // Anvil on a heavy stump.
    g.fillStyle = '#503b2c';
    g.fillRect(535, 505, 175, 145);
    g.fillStyle = '#8a8175';
    g.beginPath();
    g.moveTo(535, 470); g.lineTo(575, 445); g.lineTo(665, 445); g.lineTo(710, 470);
    g.lineTo(670, 490); g.lineTo(585, 490); g.closePath(); g.fill();
    g.fillStyle = '#a9a49a';
    g.fillRect(580, 458, 100, 28);
    g.fillStyle = '#777b7b';
    g.beginPath();
    g.moveTo(615, 486); g.lineTo(650, 486); g.lineTo(666, 520); g.lineTo(598, 520); g.closePath(); g.fill();

    // Tool bench and hanging tools.
    g.fillStyle = '#4a3326';
    g.fillRect(850, 390, 320, 150);
    g.fillStyle = '#9a704b';
    g.fillRect(830, 370, 360, 32);
    g.fillStyle = '#c49a68';
    g.fillRect(850, 404, 320, 14);
    g.fillStyle = '#3c2c22';
    g.fillRect(870, 540, 24, 110);
    g.fillRect(1125, 540, 24, 110);
    g.strokeStyle = '#b7b0a2';
    g.lineWidth = 10;
    for (const [x, y] of [[900, 245], [985, 255], [1070, 240]]) {
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 22, y + 76); g.stroke();
      g.fillStyle = '#c2b9a6';
      g.fillRect(x - 12, y - 12, 52, 14);
    }
    g.fillStyle = 'rgba(255,170,92,0.18)';
    g.beginPath(); g.ellipse(245, 520, 210, 85, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#d9c6a3';
    g.font = 'bold 18px serif';
    g.fillText('锻炉', 245, 590);
    g.fillText('铁砧', 620, 690);
    g.fillText('维修工作台', 1010, 585);
  });
}

function makeFishMarketInteriorBackground() {
  return makeCanvas(1280, 720, (g, w, h) => {
    const wall = g.createLinearGradient(0, 0, 0, 360);
    wall.addColorStop(0, '#38545b');
    wall.addColorStop(1, '#8a9b91');
    g.fillStyle = wall;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#b7a486';
    g.beginPath(); g.moveTo(70, 270); g.lineTo(1210, 270); g.lineTo(1280, 720); g.lineTo(0, 720); g.closePath(); g.fill();
    const floor = g.createLinearGradient(0, 300, 0, 720);
    floor.addColorStop(0, '#987e61'); floor.addColorStop(1, '#514b43');
    g.fillStyle = floor; g.fillRect(0, 300, w, 420);
    g.strokeStyle = 'rgba(35,50,48,0.32)'; g.lineWidth = 3;
    for (let y = 340; y < 720; y += 46) {
      const spread = (y - 300) * 0.42;
      g.beginPath(); g.moveTo(640 - spread, y); g.lineTo(640 + spread, y); g.stroke();
    }
    g.fillStyle = '#31454a'; g.fillRect(70, 72, 1140, 18);
    g.fillStyle = '#d4c7a9'; g.fillRect(160, 112, 960, 108);
    g.fillStyle = '#49656a'; g.font = 'bold 34px serif'; g.textAlign = 'center';
    g.fillText('旧港鱼市', 640, 158);
    g.font = '15px sans-serif'; g.fillText('OLD PIER FISH MARKET', 640, 190);

    g.fillStyle = '#4d382b'; g.fillRect(100, 390, 300, 140);
    g.fillStyle = '#b58a5d'; g.fillRect(82, 370, 338, 30);
    g.fillStyle = '#d5c7a4'; g.fillRect(120, 412, 260, 12);
    g.fillStyle = '#8c4f3c';
    for (let i = 0; i < 4; i++) {
      g.fillRect(135 + i * 58, 430, 44, 74);
      g.fillStyle = '#d6b98a'; g.fillRect(140 + i * 58, 438, 34, 9);
      g.fillStyle = '#8c4f3c';
    }
    g.fillStyle = '#604b38'; g.fillRect(500, 445, 280, 110);
    g.fillStyle = '#c29a68'; g.fillRect(480, 425, 320, 28);
    g.fillStyle = '#d8c7a3'; g.fillRect(520, 456, 240, 18);
    g.fillStyle = '#d5e0d8'; g.fillRect(850, 365, 300, 180);
    g.fillStyle = '#617b80'; g.fillRect(870, 385, 260, 135);
    g.fillStyle = '#b9d4d2'; g.fillRect(890, 402, 220, 10);
    g.fillStyle = '#e5d8bd'; g.font = 'bold 17px serif';
    g.fillText('鲜鱼柜台', 250, 350);
    g.fillText('分拣台', 640, 405);
    g.fillText('冰鲜储藏', 1000, 345);

    g.strokeStyle = '#d5c5a6'; g.lineWidth = 5;
    for (const x of [260, 640, 1010]) {
      g.beginPath(); g.moveTo(x, 230); g.lineTo(x, 300); g.stroke();
      g.fillStyle = '#d7b98c'; g.beginPath(); g.ellipse(x, 315, 42, 13, 0, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = 'rgba(180,225,225,0.16)';
    g.beginPath(); g.ellipse(640, 620, 330, 70, 0, 0, Math.PI * 2); g.fill();
  });
}

function makeWindmillMillInteriorBackground() {
  return makeCanvas(1280, 720, (g, w, h) => {
    const wall = g.createLinearGradient(0, 0, 0, 360);
    wall.addColorStop(0, '#594632');
    wall.addColorStop(1, '#b49362');
    g.fillStyle = wall; g.fillRect(0, 0, w, h);
    g.fillStyle = '#765a3c';
    g.beginPath(); g.moveTo(70, 270); g.lineTo(1210, 270); g.lineTo(1280, 720); g.lineTo(0, 720); g.closePath(); g.fill();
    const floor = g.createLinearGradient(0, 300, 0, 720);
    floor.addColorStop(0, '#b18b57'); floor.addColorStop(1, '#59452f');
    g.fillStyle = floor; g.fillRect(0, 300, w, 420);
    g.strokeStyle = 'rgba(48,34,23,0.36)'; g.lineWidth = 4;
    for (let y = 335; y < 720; y += 48) {
      const spread = (y - 300) * 0.42;
      g.beginPath(); g.moveTo(640 - spread, y); g.lineTo(640 + spread, y); g.stroke();
    }
    g.fillStyle = '#3d3024'; g.fillRect(0, 0, w, 28);
    for (let x = 110; x < 1200; x += 270) {
      g.fillRect(x, 60, 24, 230);
      g.fillStyle = '#a17b4e'; g.fillRect(x + 24, 80, 8, 185);
      g.fillStyle = '#3d3024';
    }
    g.fillStyle = '#d9c39a'; g.fillRect(330, 100, 620, 105);
    g.fillStyle = '#6b4d31'; g.font = 'bold 34px serif'; g.textAlign = 'center';
    g.fillText('风车磨坊', 640, 148);
    g.font = '15px sans-serif'; g.fillText('WINDMILL MILL · EST. 1846', 640, 180);

    // Grain hopper.
    g.fillStyle = '#60442c'; g.fillRect(115, 370, 260, 175);
    g.fillStyle = '#b58a54';
    g.beginPath(); g.moveTo(130, 350); g.lineTo(360, 350); g.lineTo(330, 430); g.lineTo(160, 430); g.closePath(); g.fill();
    g.fillStyle = '#e1c28a'; g.fillRect(160, 430, 170, 18);
    g.fillStyle = '#c6a36d'; g.fillRect(175, 448, 140, 80);

    // Millstone.
    g.fillStyle = '#59432f'; g.fillRect(515, 500, 250, 145);
    g.fillStyle = '#b8aa8d'; g.beginPath(); g.ellipse(640, 485, 150, 54, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#776c59'; g.lineWidth = 8;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      g.beginPath(); g.moveTo(640, 485); g.lineTo(640 + Math.cos(a) * 125, 485 + Math.sin(a) * 42); g.stroke();
    }
    g.fillStyle = '#6f5638'; g.beginPath(); g.arc(640, 485, 22, 0, Math.PI * 2); g.fill();

    // Flour bagging station.
    g.fillStyle = '#694a2e'; g.fillRect(875, 405, 280, 135);
    g.fillStyle = '#c29a61'; g.fillRect(850, 382, 330, 30);
    g.fillStyle = '#e7d6b3';
    for (let i = 0; i < 3; i++) {
      g.beginPath(); g.moveTo(900 + i * 82, 430); g.lineTo(950 + i * 82, 430); g.lineTo(958 + i * 82, 510); g.lineTo(892 + i * 82, 510); g.closePath(); g.fill();
    }
    g.fillStyle = '#f0dfb8'; g.font = 'bold 17px serif';
    g.fillText('谷物料斗', 245, 580);
    g.fillText('石磨', 640, 680);
    g.fillText('面粉装袋台', 1015, 575);
    g.fillStyle = 'rgba(240,210,150,0.15)';
    g.beginPath(); g.ellipse(640, 620, 360, 70, 0, 0, Math.PI * 2); g.fill();
  });
}

function makeHerbGreenhouseInteriorBackground() {
  return makeCanvas(1280, 720, (g, w, h) => {
    const glass = g.createLinearGradient(0, 0, 0, 390);
    glass.addColorStop(0, '#8ec5c4');
    glass.addColorStop(0.55, '#d7e8c8');
    glass.addColorStop(1, '#9ebc83');
    g.fillStyle = glass; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(62,103,83,0.55)'; g.lineWidth = 13;
    for (let x = 90; x <= 1190; x += 220) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 300); g.stroke();
    }
    for (let y = 95; y <= 285; y += 95) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
    }
    g.fillStyle = '#7c9163';
    g.beginPath(); g.moveTo(70, 280); g.lineTo(1210, 280); g.lineTo(1280, 720); g.lineTo(0, 720); g.closePath(); g.fill();
    const floor = g.createLinearGradient(0, 300, 0, 720);
    floor.addColorStop(0, '#9b875c'); floor.addColorStop(1, '#5b6542');
    g.fillStyle = floor; g.fillRect(0, 300, w, 420);
    g.strokeStyle = 'rgba(55,76,47,0.38)'; g.lineWidth = 4;
    for (let y = 340; y < 720; y += 50) {
      const spread = (y - 300) * 0.42;
      g.beginPath(); g.moveTo(640 - spread, y); g.lineTo(640 + spread, y); g.stroke();
    }
    g.fillStyle = '#4b6549'; g.fillRect(0, 0, w, 24);
    g.fillStyle = '#e1e8c9'; g.fillRect(365, 90, 550, 92);
    g.fillStyle = '#47684a'; g.textAlign = 'center'; g.font = 'bold 32px serif';
    g.fillText('风铃草 · 育苗与培植', 640, 132);
    g.font = '15px sans-serif'; g.fillText('HERB GREENHOUSE', 640, 160);

    const bench = (x, y, width, label) => {
      g.fillStyle = '#65472e'; g.fillRect(x, y, width, 92);
      g.fillStyle = '#b58a56'; g.fillRect(x - 12, y - 18, width + 24, 24);
      g.fillStyle = '#4d3927'; g.fillRect(x + 18, y + 92, 16, 52); g.fillRect(x + width - 34, y + 92, 16, 52);
      g.fillStyle = '#e2d7b8'; g.font = 'bold 16px serif'; g.fillText(label, x + width / 2, y - 28);
    };
    bench(110, 405, 260, '育苗台');
    bench(510, 430, 260, '分盆工作台');
    bench(910, 405, 260, '草药种植床');

    g.fillStyle = '#a3c17c';
    for (const x of [145, 220, 295, 545, 620, 695, 945, 1020, 1095]) {
      g.fillRect(x, 385 + (x % 2) * 8, 28, 20);
      g.strokeStyle = '#557b49'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(x + 14, 385); g.lineTo(x + 8, 350); g.moveTo(x + 14, 375); g.lineTo(x + 28, 350); g.stroke();
    }
    g.fillStyle = 'rgba(220,245,190,0.22)';
    g.beginPath(); g.ellipse(640, 620, 390, 74, 0, 0, Math.PI * 2); g.fill();
  });
}

function makeSimpleFallbackSprite(w, h, fill, shape = 'capsule') {
  const c = makeCanvas(w, h, (g) => {
    g.fillStyle = fill;
    g.strokeStyle = '#1e293b';
    g.lineWidth = 3;
    if (shape === 'circle') {
      g.beginPath();
      g.ellipse(w * 0.5, h * 0.6, w * 0.34, h * 0.28, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    } else {
      g.beginPath();
      g.roundRect(w * 0.28, h * 0.14, w * 0.44, h * 0.78, 18);
      g.fill();
      g.stroke();
    }
  });
  return { canvas: c, width: w, height: h, anchorX: w * 0.5, footY: h - 4 };
}

function makeResidentPlaceholderSprite(kind, fill, accent) {
  const c = makeCanvas(120, 200, g => {
    g.lineWidth = 3;
    g.strokeStyle = '#263344';
    g.fillStyle = fill;
    if (kind === 'mara') {
      g.beginPath(); g.moveTo(38, 82); g.lineTo(82, 82); g.lineTo(104, 190); g.lineTo(16, 190); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = accent; g.fillRect(42, 92, 36, 82);
      g.fillStyle = '#d9a77e'; g.beginPath(); g.arc(60, 48, 23, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#5b352e'; g.beginPath(); g.arc(60, 34, 27, Math.PI, Math.PI * 2); g.fill(); g.fillRect(83, 42, 12, 32);
      g.fillStyle = accent; g.beginPath(); g.arc(88, 25, 9, 0, Math.PI * 2); g.fill();
    } else if (kind === 'garrick') {
      g.beginPath(); g.moveTo(22, 82); g.lineTo(98, 82); g.lineTo(108, 190); g.lineTo(12, 190); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = accent; g.fillRect(35, 92, 50, 90);
      g.fillStyle = '#d5a27e'; g.beginPath(); g.arc(60, 48, 25, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#4a3026'; g.beginPath(); g.moveTo(35, 58); g.lineTo(42, 78); g.lineTo(60, 88); g.lineTo(80, 76); g.lineTo(86, 56); g.closePath(); g.fill();
      g.fillStyle = '#3d332b'; g.fillRect(34, 19, 52, 14);
      g.fillStyle = accent; g.fillRect(96, 102, 8, 66); g.fillRect(88, 100, 25, 9);
    } else if (kind === 'barton') {
      g.beginPath(); g.moveTo(34, 76); g.lineTo(86, 76); g.lineTo(95, 190); g.lineTo(25, 190); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = accent; g.fillRect(38, 96, 44, 84);
      g.fillStyle = '#d2a17d'; g.beginPath(); g.ellipse(60, 48, 20, 27, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#d4d0c5'; g.beginPath(); g.moveTo(40, 60); g.lineTo(60, 83); g.lineTo(82, 60); g.lineTo(78, 78); g.lineTo(60, 91); g.lineTo(42, 78); g.closePath(); g.fill();
      g.fillStyle = '#5b4a39'; g.fillRect(25, 15, 70, 9); g.fillRect(42, 2, 36, 16);
      g.strokeStyle = accent; g.lineWidth = 6; g.beginPath(); g.moveTo(100, 98); g.lineTo(108, 190); g.stroke();
    } else if (kind === 'finn') {
      g.beginPath(); g.moveTo(35, 80); g.lineTo(85, 80); g.lineTo(94, 190); g.lineTo(26, 190); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = accent; g.beginPath(); g.moveTo(38, 90); g.lineTo(82, 90); g.lineTo(76, 170); g.lineTo(44, 170); g.closePath(); g.fill();
      g.fillStyle = '#d9ad89'; g.beginPath(); g.arc(60, 48, 22, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#31556b'; g.beginPath(); g.arc(60, 38, 24, Math.PI, Math.PI * 2); g.fill(); g.fillRect(38, 34, 44, 8);
      g.strokeStyle = accent; g.lineWidth = 4; g.beginPath(); g.moveTo(22, 105); g.lineTo(7, 165); g.lineTo(27, 180); g.stroke();
    } else if (kind === 'orin') {
      g.beginPath(); g.moveTo(28, 78); g.lineTo(92, 78); g.lineTo(102, 190); g.lineTo(18, 190); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = accent; g.fillRect(34, 96, 52, 78);
      g.fillStyle = '#c99572'; g.beginPath(); g.ellipse(60, 49, 21, 28, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#b88b3e'; g.beginPath(); g.ellipse(60, 25, 48, 10, 0, 0, Math.PI * 2); g.fill(); g.fillRect(43, 7, 34, 19);
      g.fillStyle = '#5c4533'; g.fillRect(43, 57, 34, 8);
      g.strokeStyle = '#8b6b38'; g.lineWidth = 5; g.beginPath(); g.moveTo(102, 90); g.lineTo(108, 190); g.stroke();
    } else {
      g.beginPath(); g.moveTo(35, 80); g.lineTo(85, 80); g.lineTo(90, 190); g.lineTo(30, 190); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = accent; g.beginPath(); g.moveTo(37, 91); g.lineTo(83, 91); g.lineTo(78, 180); g.lineTo(42, 180); g.closePath(); g.fill();
      g.fillStyle = '#e2b493'; g.beginPath(); g.arc(60, 48, 21, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#6d5138'; g.beginPath(); g.arc(60, 40, 25, Math.PI, Math.PI * 2); g.fill();
      g.fillStyle = accent; g.beginPath(); g.moveTo(32, 34); g.lineTo(60, 4); g.lineTo(88, 34); g.closePath(); g.fill();
      g.strokeStyle = '#8b6b38'; g.lineWidth = 5; g.beginPath(); g.moveTo(99, 95); g.lineTo(105, 190); g.stroke();
    }
    g.fillStyle = '#2a2a2a';
    g.beginPath(); g.arc(52, 49, 2.3, 0, Math.PI * 2); g.arc(68, 49, 2.3, 0, Math.PI * 2); g.fill();
  });
  return { canvas: c, width: 120, height: 200, anchorX: 60, footY: 196 };
}

function makeFallbackSheet(count, w, h, fill, shape = 'capsule') {
  const frames = [];
  for (let i = 0; i < count; i++) {
    frames.push(makeSimpleFallbackSprite(w, h, fill, shape));
  }
  return { frames, refHeight: h - 10 };
}

// Paint a fallback only if its real background fails, avoiding ten full-size canvases on boot.
const backgroundFallbacks = {
  bg: () => makeSimpleFallbackBg(false),
  bg_town: () => makeSimpleFallbackBg(true),
  bg_inn_street: () => makeGreyboxBackground('inn_street'),
  bg_old_pier: () => makeGreyboxBackground('old_pier'),
  bg_windmill_hill: () => makeGreyboxBackground('windmill_hill'),
  bg_inn_interior: makeInnInteriorBackground,
  bg_blacksmith_interior: makeBlacksmithInteriorBackground,
  bg_fish_market_interior: makeFishMarketInteriorBackground,
  bg_windmill_mill_interior: makeWindmillMillInteriorBackground,
  bg_herb_greenhouse_interior: makeHerbGreenhouseInteriorBackground
};

export function initProceduralFallbacks() {
  state.assets.fg_fence = null;
  state.assets.fg_signpost = null;
  state.assets.fg_bush = null;
  state.assets.fg_town_well = null;

  const astra = state.assets.characters.astra;
  astra.walkSheets = {
    side: makeFallbackSheet(6, 120, 200, '#5a98c4'),
    front: makeFallbackSheet(6, 120, 200, '#5a98c4'),
    back: makeFallbackSheet(6, 120, 200, '#5a98c4'),
    diag_front: makeFallbackSheet(6, 120, 200, '#5a98c4'),
    diag_back: makeFallbackSheet(6, 120, 200, '#5a98c4')
  };
  astra.actions.attack = makeFallbackSheet(6, 140, 200, '#38bdf8');
  astra.idleViews = null;
  astra.portrait = makeSimpleFallbackSprite(160, 160, '#5a98c4').canvas;

  state.assets.walkSheets = astra.walkSheets;
  state.assets.attackSheet = astra.actions.attack;
  state.assets.idleViews = null;
  state.assets.portraitAstra = astra.portrait;

  const linaFallback = makeSimpleFallbackSprite(120, 200, '#6b8e5a');
  const hornFallback = makeSimpleFallbackSprite(120, 200, '#9c6644');
  state.assets.characters.lina.fallbackSingle = linaFallback;
  state.assets.characters.horn.fallbackSingle = hornFallback;
  state.assets.npc_herbalist = linaFallback;
  state.assets.npc_merchant = hornFallback;
  state.assets.npc_innkeeper = makeResidentPlaceholderSprite('mara', '#8b5366', '#e6c6a8');
  state.assets.npc_blacksmith = makeResidentPlaceholderSprite('garrick', '#58616a', '#a96f45');
  state.assets.npc_captain = makeResidentPlaceholderSprite('barton', '#596c78', '#c8b78b');
  state.assets.npc_fisher = makeResidentPlaceholderSprite('finn', '#3d7184', '#d6a75d');
  state.assets.npc_miller = makeResidentPlaceholderSprite('orin', '#8b7448', '#c8ad69');
  state.assets.npc_shepherd = makeResidentPlaceholderSprite('nia', '#6b8054', '#d9b36a');

  state.assets.slimeSheet = makeFallbackSheet(4, 100, 100, '#38bdf8', 'circle');
  state.assets.item_windflower = makeSimpleFallbackSprite(90, 90, '#7dd3fc', 'circle');
  state.assets.item_potion = makeSimpleFallbackSprite(90, 90, '#38bdf8', 'circle').canvas;
}

function sliceRect(img, [sx, sy, sw, sh, ax, fy]) {
  const c = document.createElement('canvas');
  c.width = sw;
  c.height = sh;
  c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  return { canvas: c, width: sw, height: sh, anchorX: ax, footY: fy };
}

function buildSheetFromMeta(img, meta, expectedCount) {
  if (meta && Array.isArray(meta.frames) && meta.frames.length) {
    return {
      frames: meta.frames.map(rect => sliceRect(img, rect)),
      refHeight: meta.refHeight || meta.frames[0][3]
    };
  }
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const frames = [];
  for (let i = 0; i < expectedCount; i++) {
    const sx = Math.round((i * w) / expectedCount);
    const ex = Math.round(((i + 1) * w) / expectedCount);
    const sw = Math.max(1, ex - sx);
    frames.push(sliceRect(img, [sx, 0, sw, h, sw * 0.5, h - 1]));
  }
  return { frames, refHeight: h };
}

function buildSingleFromMeta(img, meta) {
  if (Array.isArray(meta)) return sliceRect(img, meta);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  return { canvas: img, width: w, height: h, anchorX: w * 0.5, footY: h - 2 };
}

export function drawPortraitToCanvas(targetCanvas, img, cropTopRatio = 1.0) {
  if (!targetCanvas || !img) return;
  const g = targetCanvas.getContext('2d');
  g.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
  const sw = img.naturalWidth || img.width;
  const sh = (img.naturalHeight || img.height) * cropTopRatio;
  const sc = Math.min(targetCanvas.width / sw, targetCanvas.height / sh);
  const dw = sw * sc, dh = sh * sc;
  g.drawImage(img, 0, 0, sw, sh, (targetCanvas.width - dw) * 0.5, targetCanvas.height - dh, dw, dh);
}

export function refreshPortraitsUI() {
  if (state.assets.portraitAstra) {
    drawPortraitToCanvas(dom.portraitLeftCanvas, state.assets.portraitAstra, 1.0);
    const g = dom.hudAvatar.getContext('2d');
    g.clearRect(0, 0, 44, 44);
    const sw = state.assets.portraitAstra.naturalWidth || state.assets.portraitAstra.width;
    const sh = state.assets.portraitAstra.naturalHeight || state.assets.portraitAstra.height;
    const cropH = sh * 0.52;
    const cropW = cropH;
    const sx = Math.max(0, (sw - cropW) * 0.52);
    g.drawImage(state.assets.portraitAstra, sx, 0, Math.min(cropW, sw - sx), cropH, 0, 0, 44, 44);
  }
  if (state.assets.item_potion) {
    drawPortraitToCanvas(dom.hudPotionCanvas, state.assets.item_potion, 1.0);
  }
}

function applyManifestAsset(def, img) {
  const meta = SPRITES_DATA[def.key] || null;
  const charSet = def.charId ? state.assets.characters[def.charId] : null;

  if (def.kind === 'bg') {
    state.assets[def.key] = img;
    updateSceneRect();
  } else if (def.kind === 'fg' || def.kind === 'prop') {
    state.assets[def.key] = img;
  } else if (def.kind === 'char_walk' && charSet) {
    charSet.walkSheets[def.dir] = buildSheetFromMeta(img, meta, def.frames || 6);
  } else if (def.kind === 'char_idle' && charSet) {
    const sheet = buildSheetFromMeta(img, meta, def.frames || 4);
    charSet.idleViews = sheet;
    if (def.charId === 'astra') state.assets.idleViews = sheet;
  } else if (def.kind === 'char_action' && charSet) {
    const sheet = buildSheetFromMeta(img, meta, def.frames || 6);
    charSet.actions[def.actionName] = sheet;
    if (def.charId === 'astra' && def.actionName === 'attack') state.assets.attackSheet = sheet;
  } else if (def.kind === 'portrait') {
    const c = buildSingleFromMeta(img, meta).canvas;
    state.assets.characters.astra.portrait = c;
    state.assets.portraitAstra = c;
    refreshPortraitsUI();
  } else if (def.kind === 'npc') {
    const single = buildSingleFromMeta(img, meta);
    state.assets[def.key] = single;
    if (charSet) {
      charSet.fallbackSingle = single;
      charSet.portrait = single.canvas;
    }
  } else if (def.kind === 'slime') {
    state.assets.slimeSheet = buildSheetFromMeta(img, meta, def.frames || 4);
  } else if (def.kind === 'item_icon') {
    state.assets.itemIcons[def.itemId] = img;
  } else if (def.kind === 'item') {
    state.assets.item_windflower = buildSingleFromMeta(img, meta);
    state.assets.itemIcons.windflower = state.assets.item_windflower.canvas;
  } else if (def.kind === 'potion') {
    state.assets.item_potion = buildSingleFromMeta(img, meta).canvas;
    state.assets.itemIcons.windflower_potion = state.assets.item_potion;
    refreshPortraitsUI();
  }
}

export async function loadDefaultAssets() {
  // Only load optional character sheets that exist in SPRITES_DATA so zero 404 requests occur
  const activeManifest = ASSET_MANIFEST.filter(def => !def.optional || Boolean(SPRITES_DATA[def.key]));
  const total = activeManifest.length;
  let done = 0;
  let ok = 0;

  const updateProgress = (label) => {
    const pct = Math.round((done / Math.max(1, total)) * 100);
    dom.loadingBarFill.style.width = `${pct}%`;
    dom.loadingStatus.textContent = `${done} / ${total}${label ? ' · ' + label : ''}`;
  };
  updateProgress('准备资源');

  await Promise.all(activeManifest.map(def => new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      try {
        applyManifestAsset(def, img);
        state.loadedFlags[def.key] = true;
        ok++;
      } catch (err) {
        console.warn(`[AssetLoader] 资源解析失败 (${def.path}):`, err);
      }
      done++;
      updateProgress(def.label);
      resolve();
    };
    img.onerror = () => {
      console.warn(`[AssetLoader] 资源加载失败，使用程序占位图: ${def.path}`);
      done++;
      updateProgress(def.label);
      resolve();
    };
    img.src = def.path;
  })));

  for (const [key, draw] of Object.entries(backgroundFallbacks)) {
    if (!state.loadedFlags[key]) state.assets[key] = draw();
  }
  updateSceneRect();
  refreshPortraitsUI();
  dom.loadingOverlay.classList.add('hidden');
  if (ok < total) {
    showToast(`已载入 ${ok}/${total} 项资源，缺失项已使用占位图`, 3200);
  }
}
