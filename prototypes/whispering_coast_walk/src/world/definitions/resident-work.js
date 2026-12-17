// Each line stocks an item at one building. Inputs come from harvest, purchase or both.
// Recipe lines derive their input quantities and production station from the recipe.
export const RESIDENT_WORK_LINES = {
  lina: [{
    buildingId: 'herb_greenhouse',
    itemId: 'windflower_potion',
    stockTarget: 3,
    deliveryPoiId: 'herb_beds',
    recipeId: 'greenhouse_potion',
    sources: {
      windflower: { harvest: { nodeId: 'greenhouse_herbs_01', poiId: 'herb_beds' } },
      glass_bottle: { purchase: { buildingId: 'port_warehouse', poiId: 'warehouse_door', unitPrice: 3 } }
    }
  }],
  horn: [{
    buildingId: 'horn_shop',
    itemId: 'windflower_potion',
    stockTarget: 4,
    deliveryPoiId: 'market_stall',
    sources: {
      windflower_potion: { purchase: { buildingId: 'herb_greenhouse', poiId: 'potting_table', unitPrice: 9 } }
    }
  }],
  nia: [{
    buildingId: 'horn_shop',
    itemId: 'wool',
    stockTarget: 3,
    deliveryPoiId: 'market_stall',
    sources: {
      wool: { harvest: { nodeId: 'pasture_wool_01', poiId: 'sheep_pasture' }, salePrice: 3 }
    }
  }],
  finn: [{
    buildingId: 'fish_market',
    itemId: 'fish_raw',
    stockTarget: 6,
    deliveryPoiId: 'ice_storage',
    sources: {
      fish_raw: {
        harvest: { nodeId: 'pier_fish_trap_01', poiId: 'fishing_spot_west' },
        salePrice: 7
      }
    }
  }],
  orin: [{
    buildingId: 'windmill_mill',
    itemId: 'flour',
    stockTarget: 3,
    deliveryPoiId: 'grain_hopper',
    recipeId: 'windmill_flour',
    sources: {
      wheat_grain: { harvest: { nodeId: 'hill_wheat_plot_01', poiId: 'wheat_field' } }
    }
  }, {
    buildingId: 'windmill_mill',
    itemId: 'repair_tools',
    stockTarget: 1,
    deliveryPoiId: 'grain_hopper',
    sources: {
      repair_tools: { purchase: { buildingId: 'blacksmith_shop', poiId: 'tool_bench', unitPrice: 24 } }
    }
  }],
  mara: [{
    buildingId: 'seabreeze_inn',
    itemId: 'prepared_meal',
    stockTarget: 8,
    deliveryPoiId: 'inn_counter',
    recipeId: 'inn_meal',
    sources: {
      fish_raw: { purchase: { buildingId: 'fish_market', poiId: 'fish_counter', unitPrice: 8 } },
      flour: { purchase: { buildingId: 'windmill_mill', poiId: 'flour_station', unitPrice: 6 } }
    }
  }],
  garrick: [{
    buildingId: 'blacksmith_shop',
    itemId: 'repair_tools',
    stockTarget: 1,
    deliveryPoiId: 'tool_bench',
    recipeId: 'blacksmith_repair_tools',
    sources: {
      iron_ore: {
        harvest: { nodeId: 'blacksmith_iron_crate_01', poiId: 'iron_ore_crate' },
        purchase: { buildingId: 'port_warehouse', poiId: 'warehouse_door', unitPrice: 8 }
      },
      timber: {
        harvest: { nodeId: 'blacksmith_timber_stack_01', poiId: 'blacksmith_timber_stack' },
        purchase: { buildingId: 'port_warehouse', poiId: 'warehouse_door', unitPrice: 4 }
      }
    }
  }]
};
