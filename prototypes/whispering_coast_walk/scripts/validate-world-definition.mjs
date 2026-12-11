import { OUTDOOR_SPACES } from '../src/world/definitions/spaces.js';
import { SPACE_CONNECTIONS } from '../src/world/definitions/connections.js';
import { findSpaceRoute } from '../src/world/queries/space-graph.js';
import { validateWorldDefinition } from '../src/world/validation/validate-world.js';

const result = validateWorldDefinition(OUTDOOR_SPACES, SPACE_CONNECTIONS);

for (const warning of result.warnings) {
  console.warn(`[world warning] ${warning}`);
}

if (!result.valid) {
  for (const error of result.errors) {
    console.error(`[world error] ${error}`);
  }
  process.exitCode = 1;
} else {
  for (const start of OUTDOOR_SPACES) {
    for (const target of OUTDOOR_SPACES) {
      if (start.id === target.id) continue;
      const route = findSpaceRoute(OUTDOOR_SPACES, SPACE_CONNECTIONS, start.id, target.id);
      if (!route) {
        console.error(`[world error] No route from ${start.id} to ${target.id}.`);
        process.exitCode = 1;
      }
    }
  }

  if (process.exitCode !== 1) {
    console.log(
      `World definition valid: ${OUTDOOR_SPACES.length} spaces, ${SPACE_CONNECTIONS.length} connections; all space pairs are routable.`
    );
  }
}
