import { addItem, canAddItems, getItemCount, removeItem } from '../entities/inventory.js';

export const PRODUCTION_RECIPES = {
  windmill_flour: {
    id: 'windmill_flour',
    name: '磨制面粉',
    buildingId: 'windmill_mill',
    workstationId: 'millstone',
    inputs: { wheat_grain: 2 },
    outputs: { flour: 1 },
    durationMinutes: 30
  },
  inn_meal: {
    id: 'inn_meal',
    name: '制作旅馆热餐',
    buildingId: 'seabreeze_inn',
    workstationId: 'front_desk',
    inputs: { fish_raw: 1, flour: 1 },
    outputs: { prepared_meal: 2 },
    durationMinutes: 20
  },
  greenhouse_potion: {
    id: 'greenhouse_potion',
    name: '熬制风铃草药水',
    buildingId: 'herb_greenhouse',
    workstationId: 'potting_table',
    inputs: { windflower: 1, glass_bottle: 1 },
    outputs: { windflower_potion: 1 },
    durationMinutes: 45
  },
  blacksmith_repair_tools: {
    id: 'blacksmith_repair_tools',
    name: '锻造维修工具',
    buildingId: 'blacksmith_shop',
    workstationId: 'anvil',
    inputs: { iron_ore: 1, timber: 1 },
    outputs: { repair_tools: 1 },
    durationMinutes: 40
  }
};

export function getProductionRecipe(recipeId) {
  const recipe = PRODUCTION_RECIPES[recipeId];
  if (!recipe) throw new Error('Unknown production recipe: ' + recipeId);
  return recipe;
}

export function hasActiveProductionJob(jobs, recipeId) {
  return jobs.some(job => job.recipeId === recipeId && (job.status === 'running' || job.status === 'blocked'));
}

export function isProductionStationBusy(jobs, recipe) {
  return jobs.some(job => job.buildingId === recipe.buildingId
    && job.workstationId === recipe.workstationId
    && (job.status === 'running' || job.status === 'blocked'));
}

export function startProductionJob(jobs, recipeId, inventory, jobId) {
  const recipe = getProductionRecipe(recipeId);
  if (inventory.id !== 'building:' + recipe.buildingId) throw new Error('Production inventory does not belong to the recipe building.');
  if (!jobId || jobs.some(job => job.id === jobId)) throw new Error('Production job id must be unique.');

  if (isProductionStationBusy(jobs, recipe)) return null;

  for (const [itemId, quantity] of Object.entries(recipe.inputs)) {
    if (getItemCount(inventory, itemId) < quantity) return null;
  }
  for (const [itemId, quantity] of Object.entries(recipe.inputs)) {
    if (!removeItem(inventory, itemId, quantity)) throw new Error('Production input changed after validation: ' + itemId);
  }

  const job = {
    id: jobId,
    recipeId,
    buildingId: recipe.buildingId,
    workstationId: recipe.workstationId,
    remainingMinutes: recipe.durationMinutes,
    status: 'running'
  };
  jobs.push(job);
  return job;
}

export function advanceProductionJobs(jobs, buildingInventories, gameMinutes) {
  if (!Number.isFinite(gameMinutes) || gameMinutes < 0) throw new Error('Production update delta must be non-negative.');
  const activeJobs = [];
  const completedJobs = [];

  for (const job of jobs) {
    const recipe = getProductionRecipe(job.recipeId);
    const inventory = buildingInventories[job.buildingId];
    if (!inventory) throw new Error('Production building inventory is missing: ' + job.buildingId);

    if (job.status === 'running') {
      job.remainingMinutes = Math.max(0, job.remainingMinutes - gameMinutes);
      if (job.remainingMinutes > 0) {
        activeJobs.push(job);
        continue;
      }
    }

    const outputsFit = Object.entries(recipe.outputs).every(([itemId, quantity]) => canAddItems(inventory, itemId, quantity));
    if (!outputsFit) {
      job.status = 'blocked';
      job.remainingMinutes = 0;
      activeJobs.push(job);
      continue;
    }

    for (const [itemId, quantity] of Object.entries(recipe.outputs)) {
      if (addItem(inventory, itemId, quantity) !== quantity) throw new Error('Production output could not be committed: ' + itemId);
    }
    job.status = 'completed';
    completedJobs.push({ ...job, name: recipe.name });
  }

  jobs.splice(0, jobs.length, ...activeJobs);
  return completedJobs;
}

export function restoreProductionJobs(savedJobs) {
  if (!Array.isArray(savedJobs)) throw new Error('Saved production jobs must be an array.');
  const ids = new Set();
  const occupied = new Set();
  return savedJobs.map(job => {
    const recipe = getProductionRecipe(job.recipeId);
    const station = recipe.buildingId + '/' + recipe.workstationId;
    if (ids.has(job.id) || occupied.has(station)) throw new Error('Duplicate production job or occupied station.');
    ids.add(job.id);
    occupied.add(station);
    if (!job.id || job.buildingId !== recipe.buildingId || job.workstationId !== recipe.workstationId
      || !Number.isFinite(job.remainingMinutes) || job.remainingMinutes < 0
      || !['running', 'blocked'].includes(job.status)) {
      throw new Error('Saved production job is invalid: ' + (job.id || job.recipeId));
    }
    return {
      id: job.id,
      recipeId: job.recipeId,
      buildingId: job.buildingId,
      workstationId: job.workstationId,
      remainingMinutes: job.remainingMinutes,
      status: job.status
    };
  });
}
