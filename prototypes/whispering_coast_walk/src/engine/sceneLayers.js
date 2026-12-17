// Artwork coordinates use a 1280 × 720 reference. A service pose is local to
// the painted fixture. The navigation point remains on its accessible side.
const workstations = {
  inn_interior: {
    inn_counter: {
      owner: 'mara', x: 317, foot: 455,
      front: 'M150 338 L250 336 L380 331 L385 329 Q379 303 414 306 Q454 304 439 331 L492 334 V540 H150Z'
    }
  },
  blacksmith_interior: {
    blacksmith_anvil: {
      owner: 'garrick', x: 620, foot: 472,
      front: 'M539 361 L547 354 H581 L585 351 H660 L665 356 L727 361 Q714 378 670 390 Q649 404 670 427 L693 432 L703 527 H531 L543 432 L572 427 Q601 401 566 383 L539 372Z'
    },
    tool_bench: {
      owner: 'garrick', x: 960, foot: 463,
      front: 'M740 362 H774 V340 H844 V360 H858 V350 H902 L923 359 H945 L950 326 H966 L970 358 H1070 V510 H740Z'
    }
  },
  fish_market_interior: {
    fish_counter: {
      owner: 'finn', x: 263, foot: 450,
      front: 'M160 375 L212 364 L224 339 L235 335 V317 L216 314 L207 301 H268 L260 315 L244 317 V335 L289 334 L291 304 L274 301 L266 289 H330 L321 303 L300 304 L300 334 L315 336 L319 354 H390 V535 H160Z'
    },
    sorting_table: {
      owner: 'finn', x: 637, foot: 467,
      front: 'M460 371 L505 344 Q544 327 585 343 L580 351 L601 351 V334 H661 L672 353 H820 V495 H460Z'
    }
  },
  windmill_mill_interior: {
    millstone: {
      owner: 'orin', x: 548, foot: 423,
      front: 'M468 330 Q477 316 578 311 V285 H600 V87 H662 V276 H711 V310 L804 330 V510 H468Z'
    }
  },
  herb_greenhouse_interior: {
    herb_beds: {
      owner: 'lina', x: 969, foot: 461,
      front: 'M870 383 L890 378 L904 371 L919 377 L932 369 L949 378 L963 368 L974 376 L980 367 L987 371 L985 357 L996 362 L1007 346 L1009 359 L1024 351 L1021 362 L1034 358 L1031 375 L1067 387 V520 H870Z'
    },
    potting_table: {
      owner: 'lina', x: 641, foot: 450,
      front: 'M467 356 L515 346 L580 349 L600 345 V318 H638 V345 L683 347 L708 327 L729 349 H795 V520 H467Z'
    }
  }
};

export function getWorkPose(res, scene) {
  const pose = workstations[scene.id]?.[res.currentPoiId];
  if (!pose || pose.owner !== res.id || res.isMoving) return null;
  const point = scene.pois[res.currentPoiId];
  if (Math.hypot(res.x - point.x, res.y - point.y) > 0.026) return null;
  return pose;
}

// Leave the original background visible through the cutout. This never
// repaints a rectangle of floor, another actor, or a customer's legs.
const clips = new Map();
export function clipWorker(ctx, pose, rect) {
  if (!clips.has(pose)) clips.set(pose, new Path2D('M0 0 H1280 V720 H0Z ' + pose.front));
  const transform = ctx.getTransform();
  ctx.translate(rect.x, rect.y);
  ctx.scale(rect.w / 1280, rect.h / 720);
  ctx.clip(clips.get(pose), 'evenodd');
  ctx.setTransform(transform);
}

export function getResourceAnchor(node) {
  // The pot is on the stone ledge. Harvesting still takes place at its foot.
  return node.resourceId === 'greenhouse_herbs' ? { x: 0.852, y: 0.623 } : node;
}

export function drawGroundItem(ctx, art, point, size) {
  const ratio = size / Math.max(art.width, art.height);
  const w = art.width * ratio, h = art.height * ratio;
  ctx.drawImage(art, point.x - w / 2, point.y - h, w, h);
}

// Inset to the visible base of each transparent square sprite.
const padding = { fish_basket: 0.126, market_crate: 0.096, planter: 0.148, ore_bin: 0.09, planks: 0.11, flour_sack: 0.04 };

export function drawProp(ctx, assets, id, pos, size, contents = null) {
  const art = assets['prop_' + id];
  if (!art) return false;
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.scale(size, size);
  ctx.fillStyle = 'rgba(63, 38, 18, .23)';
  ctx.beginPath();
  ctx.ellipse(0.02, -0.042, 0.485, 0.096, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.drawImage(art, -0.5, padding[id] - 1, 1, 1);
  if (contents) {
    // Open at the back, clipped to the inside of the near rim.
    ctx.beginPath();
    ctx.moveTo(-0.46, -1.6);
    ctx.lineTo(0.46, -1.6);
    if (id === 'fish_basket') {
      ctx.lineTo(0.40, -0.38);
      ctx.quadraticCurveTo(0, -0.18, -0.40, -0.38);
    } else if (id === 'market_crate') {
      ctx.lineTo(0.32, -0.316);
      ctx.lineTo(-0.39, -0.385);
    } else {
      ctx.lineTo(0.42, -0.37);
      ctx.lineTo(-0.42, -0.4);
    }
    ctx.closePath();
    ctx.clip();
    contents(ctx);
  }
  ctx.restore();
  return true;
}
