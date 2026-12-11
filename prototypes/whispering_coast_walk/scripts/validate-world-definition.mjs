import { OUTDOOR_SPACES } from '../src/world/definitions/spaces.js';
import { SPACE_CONNECTIONS } from '../src/world/definitions/connections.js';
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
  console.log(
    `World definition valid: ${OUTDOOR_SPACES.length} spaces, ${SPACE_CONNECTIONS.length} connections.`
  );
}
