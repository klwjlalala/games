import { BUILDINGS } from '../definitions/buildings.js';

export function getBuilding(buildingId) {
  return BUILDINGS[buildingId] || null;
}

export function getBuildingForPortal(sceneId, portal) {
  if (!portal.buildingId) return null;

  const building = getBuilding(portal.buildingId);
  if (!building) throw new Error(`Unknown building on portal: ${sceneId}/${portal.id}/${portal.buildingId}`);
  if (building.exteriorSceneId !== sceneId || building.entrancePortalId !== portal.id) {
    throw new Error(`Building entrance does not match its definition: ${building.id}`);
  }

  return building;
}

export function getBuildingForHotspot(sceneId, hotspot) {
  if (!hotspot.buildingId) return null;

  const building = getBuilding(hotspot.buildingId);
  if (!building) throw new Error(`Unknown building on hotspot: ${sceneId}/${hotspot.id}/${hotspot.buildingId}`);
  if (building.exteriorSceneId !== sceneId || building.exteriorPoiId !== hotspot.id) {
    throw new Error(`Building exterior hotspot does not match its definition: ${building.id}`);
  }

  return building;
}

export function getWorkstationForHotspot(sceneId, hotspot) {
  if (!hotspot.workstationId) return null;

  const building = Object.values(BUILDINGS).find(item => item.interiorSceneId === sceneId);
  if (!building) throw new Error(`Workstation hotspot is outside a building interior: ${sceneId}/${hotspot.id}`);

  const workstation = building.workstations.find(item =>
    item.id === hotspot.workstationId && item.hotspotId === hotspot.id
  );
  if (!workstation) throw new Error(`Unknown workstation hotspot: ${sceneId}/${hotspot.id}`);

  return { building, workstation };
}

export function isBuildingOpen(building, timeModeId) {
  return building.opening.openModes.includes(timeModeId);
}
